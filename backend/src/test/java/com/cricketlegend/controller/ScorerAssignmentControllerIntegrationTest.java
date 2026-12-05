package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.service.KeycloakProvisioningService;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165, the manager side {@code /api/v1/manage/clubs/{clubId}/matches/{matchId}/scorers} through real HTTP and real
 * Postgres. Permission is a role table with a real match (a random id would be a 404 before the permission decides, so these
 * cannot sit in {@link PermissionMatrixIntegrationTest}'s table); reach is proved with a derby of two sections; the daily
 * invitation limit is the one shared with grants and team managers. Keycloak is mocked.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class ScorerAssignmentControllerIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String BASE = "/api/v1/manage/clubs/{clubId}";

    @MockitoBean private KeycloakProvisioningService keycloak;
    @Autowired private ScorerAssignmentRepository scorerRepository;

    private World w;
    private Match m;
    private Person manager;
    private Person existing;

    @BeforeEach
    void fixture() {
        w = world();
        m = match(w, hoursFromNow(48));
        manager = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        existing = account("Eve", "Existing");
    }

    private String body(Person who) throws Exception {
        return objectMapper.writeValueAsString(Map.of("email", who.getEmail(), "firstName", who.getFirstName(), "lastName", who.getLastName()));
    }

    private ResultActions add(Person caller, Match match, Person who) throws Exception {
        return mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), match.getId()).with(as(caller))
                .contentType(MediaType.APPLICATION_JSON).content(body(who)));
    }

    private ResultActions list(Person caller, Match match) throws Exception {
        return mockMvc.perform(get(BASE + "/matches/{m}/scorers", w.club().getId(), match.getId()).with(as(caller)));
    }

    private ScorerAssignment scorer(Person who, Match match) {
        return scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(match.getId()).personId(who.getId()).build());
    }

    /** A derby of the club's 1st XI (Seniors) against a team of another section of the same club. */
    private record Derby(Section awaySection, Team awayTeam, Match match) {}

    private Derby derby() {
        Section juniors = section(w.club(), "Juniors");
        Team under13 = team(w.club(), juniors, "U13");
        Match derby = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(under13.getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(48)).venue("V").active(true).build());
        return new Derby(juniors, under13, derby);
    }

    // ------------------------------------------------------------------ assign: permission per built-in role

    @Test
    void aManagerAssignsAnExistingAccountAndTheResultCarriesNoEmailPhoneOrPersonId() throws Exception {
        String response = add(manager, m, existing).andExpect(status().isCreated())
                .andExpect(jsonPath("$.accountExisted").value(true))
                .andExpect(jsonPath("$.invitationSent").value(false))
                .andExpect(jsonPath("$.invitationFailed").value(false))
                .andExpect(jsonPath("$.assignment.name").value("Eve Existing"))
                .andExpect(jsonPath("$.assignment.matchId").value(m.getId().toString()))
                .andExpect(jsonPath("$.assignment.active").value(true))
                .andReturn().getResponse().getContentAsString();

        JsonNode node = json(response);
        assertThat(keys(node)).containsExactlyInAnyOrder("assignment", "accountExisted", "invitationSent", "invitationFailed");
        assertThat(keys(node.get("assignment"))).containsExactlyInAnyOrder("id", "matchId", "name", "invited", "active", "activeUntil", "self");
        assertThat(allTextValues(node)).noneMatch(v -> v.contains("@") || v.equals(existing.getId().toString()));
        verify(keycloak, never()).provisionAccount(any());
        assertThat(scorerRepository.findByMatchId(m.getId())).singleElement().satisfies(a -> {
            assertThat(a.getPersonId()).isEqualTo(existing.getId());
            assertThat(a.getClubId()).isEqualTo(w.club().getId());
            assertThat(a.getGrantedByPersonId()).isEqualTo(manager.getId());
        });
    }

    @Test
    void anUnknownEmailGetsExactlyOneInvitationAndAPersonRecord() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("email", "brand.new@example.com", "firstName", "Brand", "lastName", "New"));

        mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), m.getId()).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accountExisted").value(false))
                .andExpect(jsonPath("$.invitationSent").value(true))
                .andExpect(jsonPath("$.assignment.invited").value(true));

        verify(keycloak, times(1)).provisionAccount(any());
        assertThat(personRepository.findByEmailIgnoreCase("brand.new@example.com")).isPresent();
        assertThat(scorerRepository.findByMatchId(m.getId())).singleElement().satisfies(a -> assertThat(a.getInvitationSentAt()).isNotNull());
    }

    @Test
    void aKeycloakFailureKeepsTheAssignmentAndSaysTheInvitationFailed() throws Exception {
        doThrow(new KeycloakProvisioningException("down", new RuntimeException("boom"))).when(keycloak).provisionAccount(any());
        String body = objectMapper.writeValueAsString(Map.of("email", "flaky@example.com", "firstName", "Fla", "lastName", "Ky"));

        mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), m.getId()).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.invitationFailed").value(true))
                .andExpect(jsonPath("$.invitationSent").value(false));

        assertThat(scorerRepository.findByMatchId(m.getId())).hasSize(1);
    }

    @Test
    void assigningNeedsSelectionManageOrMatchesEditSoManagerCoordinatorAndTeamManagerRolesMayAndScorerGrantViewerAndNobodyMayNot() throws Exception {
        Person eve = account("Eve", "Candidate");
        for (UUID role : List.of(MANAGER_ROLE, COORDINATOR_ROLE, TEAM_MANAGER_ROLE)) {
            Person caller = withRole(role, ScopeType.CLUB, w.club().getId());
            Match target = match(w, hoursFromNow(60));
            add(caller, target, eve).andExpect(status().isCreated());
        }
        for (UUID role : List.of(SCORER_ROLE, VIEWER_ROLE)) {
            Person caller = withRole(role, ScopeType.CLUB, w.club().getId());
            add(caller, m, eve).andExpect(status().isForbidden());
        }
        add(account("No", "Grant"), m, eve).andExpect(status().isForbidden());
        mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), m.getId()).contentType(MediaType.APPLICATION_JSON).content(body(eve)))
                .andExpect(status().isUnauthorized());
        assertThat(scorerRepository.findByMatchId(m.getId())).isEmpty();
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void listingIsOpenToEveryRoleWithAViewPermissionAndRefusedToALoginWithNoGrant() throws Exception {
        scorer(existing, m);
        for (UUID role : List.of(MANAGER_ROLE, COORDINATOR_ROLE, TEAM_MANAGER_ROLE, SCORER_ROLE, VIEWER_ROLE)) {
            list(withRole(role, ScopeType.CLUB, w.club().getId()), m).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        }
        list(account("No", "Grant"), m).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/matches/{m}/scorers", w.club().getId(), m.getId())).andExpect(status().isUnauthorized());
    }

    @Test
    void aSignedInScorerAssignmentHolderGets403OnTheManageEndpointsNotJustAHiddenButton() throws Exception {
        Person scorerPerson = account("Sam", "Scorer");
        scorer(scorerPerson, m);

        list(scorerPerson, m).andExpect(status().isForbidden());
        add(scorerPerson, m, existing).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/matches", w.club().getId()).with(as(scorerPerson))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/team-selection?seasonId={s}", w.club().getId(), w.season().getId()).with(as(scorerPerson)))
                .andExpect(status().isForbidden());
    }

    // ------------------------------------------------------------------ reach

    @Test
    void aSectionScopedCoordinatorMayAssignOnAMatchOfTheirSectionAsHomeOrAwayAndNotWhenNeitherSideIsTheirs() throws Exception {
        Derby d = derby();
        Person seniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, w.section().getId());
        Person juniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, d.awaySection().getId());
        Section other = section(w.club(), "Social");
        Person socialCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());
        Person eve = account("Eve", "Candidate");

        add(seniorsCoordinator, d.match(), eve).andExpect(status().isCreated()); // home side
        scorerRepository.deleteAll(scorerRepository.findByMatchId(d.match().getId()));
        add(juniorsCoordinator, d.match(), eve).andExpect(status().isCreated()); // away side
        scorerRepository.deleteAll(scorerRepository.findByMatchId(d.match().getId()));
        add(socialCoordinator, d.match(), eve).andExpect(status().isForbidden()); // neither
        list(socialCoordinator, d.match()).andExpect(status().isForbidden());
        add(juniorsCoordinator, m, eve).andExpect(status().isForbidden()); // a Seniors-only match, not theirs
        assertThat(scorerRepository.findByMatchId(d.match().getId())).isEmpty();
        assertThat(scorerRepository.findByMatchId(m.getId())).isEmpty();
    }

    @Test
    void aMatchAgainstAnotherClubIsReachedThroughTheOwnTeamsSectionOnly() throws Exception {
        Person seniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, w.section().getId());
        Section other = section(w.club(), "Social");
        Person socialCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());

        add(seniorsCoordinator, m, existing).andExpect(status().isCreated());
        add(socialCoordinator, m, account("Una", "Other")).andExpect(status().isForbidden());
    }

    @Test
    void aMatchOfAnotherClubOrAnUnknownMatchIs404ForAManagerOfThisClub() throws Exception {
        World elsewhere = world();
        Match foreign = match(elsewhere, hoursFromNow(5));

        add(manager, foreign, existing).andExpect(status().isNotFound());
        list(manager, foreign).andExpect(status().isNotFound());
        mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), UUID.randomUUID()).with(as(manager))
                .contentType(MediaType.APPLICATION_JSON).content(body(existing))).andExpect(status().isNotFound());
        assertThat(scorerRepository.findByMatchId(foreign.getId())).isEmpty();
    }

    // ------------------------------------------------------------------ duplicate, suspended, several

    @Test
    void theSamePersonTwiceIsA409AndSeveralScorersMayShareAMatch() throws Exception {
        Person other = account("Olly", "Other");

        add(manager, m, existing).andExpect(status().isCreated());
        add(manager, m, existing).andExpect(status().isConflict());
        add(manager, m, other).andExpect(status().isCreated());

        assertThat(scorerRepository.findByMatchId(m.getId())).hasSize(2);
        list(manager, m).andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void aSuspendedPersonIsRefusedWith409AndNothingIsSaved() throws Exception {
        Person suspended = account("Sue", "Suspended");
        suspended.setStatus(PersonStatus.SUSPENDED);
        personRepository.save(suspended);

        add(manager, m, suspended).andExpect(status().isConflict());

        assertThat(scorerRepository.findByMatchId(m.getId())).isEmpty();
    }

    @Test
    void aTeamManagerOnTheSameMatchMayAlsoBeItsScorer() throws Exception {
        assignMatch(w, existing, m);

        add(manager, m, existing).andExpect(status().isCreated());

        assertThat(scorerRepository.findByMatchId(m.getId())).hasSize(1);
        assertThat(assignmentRepository.findByTeamId(w.team().getId())).hasSize(1);
    }

    @Test
    void invalidBodiesAreA400() throws Exception {
        for (String bad : List.of("{}", "{\"email\":\"not-an-email\",\"firstName\":\"A\",\"lastName\":\"B\"}",
                "{\"email\":\"a@b.com\",\"firstName\":\"\",\"lastName\":\"B\"}")) {
            mockMvc.perform(post(BASE + "/matches/{m}/scorers", w.club().getId(), m.getId()).with(as(manager))
                    .contentType(MediaType.APPLICATION_JSON).content(bad)).andExpect(status().isBadRequest());
        }
    }

    // ------------------------------------------------------------------ the shared invitation limit

    @Test
    void scorerInvitationsCountAgainstTheSameDailyLimitAsGrantsAndTeamManagers() throws Exception {
        for (int i = 0; i < 20; i++) {
            Person p = account("Old" + i, "Invitee");
            scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(m.getId()).personId(p.getId())
                    .invitationSentAt(Instant.now().minusSeconds(60)).build());
        }

        add(manager, m, existing).andExpect(status().isTooManyRequests());

        assertThat(scorerRepository.findByMatchId(m.getId())).hasSize(20);
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void teamManagerInvitationsAlsoBlockAScorerInvitation() throws Exception {
        for (int i = 0; i < 20; i++) {
            Person p = account("Tm" + i, "Invitee");
            var a = assignMatch(w, p, m);
            a.setInvitationSentAt(Instant.now().minusSeconds(60));
            assignmentRepository.save(a);
        }

        add(manager, m, existing).andExpect(status().isTooManyRequests());
    }

    // ------------------------------------------------------------------ remove

    @Test
    void removingNeedsTheSamePermissionAsAssigningAndKeepsTheOthers() throws Exception {
        ScorerAssignment a = scorer(existing, m);
        ScorerAssignment keep = scorer(account("Kay", "Keeper"), m);
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");

        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), a.getId()).with(as(viewer))).andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), a.getId()).with(as(nobody))).andExpect(status().isForbidden());
        assertThat(scorerRepository.findById(a.getId())).isPresent();

        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), a.getId()).with(as(manager))).andExpect(status().isNoContent());

        assertThat(scorerRepository.findById(a.getId())).isEmpty();
        assertThat(scorerRepository.findById(keep.getId())).isPresent();
    }

    @Test
    void aPersonMayRemoveTheirOwnScorerAssignmentWithNoConflict() throws Exception {
        ScorerAssignment own = scorer(manager, m);

        list(manager, m).andExpect(jsonPath("$[0].self").value(true));
        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), own.getId()).with(as(manager))).andExpect(status().isNoContent());

        assertThat(scorerRepository.findById(own.getId())).isEmpty();
    }

    @Test
    void removingAnUnknownOrAnotherClubsAssignmentIs404() throws Exception {
        World elsewhere = world();
        ScorerAssignment foreign = scorerRepository.save(ScorerAssignment.builder().clubId(elsewhere.club().getId())
                .matchId(match(elsewhere, hoursFromNow(5)).getId()).personId(existing.getId()).build());

        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), UUID.randomUUID()).with(as(manager))).andExpect(status().isNotFound());
        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), foreign.getId()).with(as(manager))).andExpect(status().isNotFound());
        assertThat(scorerRepository.findById(foreign.getId())).isPresent();
    }

    @Test
    void aSectionScopedCallerCannotRemoveAScorerOfAMatchOutsideTheirSections() throws Exception {
        ScorerAssignment a = scorer(existing, m);
        Section other = section(w.club(), "Social");
        Person socialCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());

        mockMvc.perform(delete(BASE + "/scorers/{id}", w.club().getId(), a.getId()).with(as(socialCoordinator))).andExpect(status().isForbidden());
        assertThat(scorerRepository.findById(a.getId())).isPresent();
    }

    @Test
    void deletingAnEmptyMatchRemovesItsScorerAssignmentsAndNoOtherMatchesAssignments() throws Exception {
        Match gone = match(w, hoursFromNow(70));
        ScorerAssignment on = scorer(existing, gone);
        ScorerAssignment elsewhere = scorer(existing, m);

        mockMvc.perform(delete(BASE + "/matches/{m}", w.club().getId(), gone.getId()).with(as(manager))).andExpect(status().isNoContent());

        // the database cascade removes the rows behind the persistence context's back, so count in SQL
        assertThat(jdbc.queryForObject("select count(*) from scorer_assignment where id = ?", Integer.class, on.getId())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from scorer_assignment where id = ?", Integer.class, elsewhere.getId())).isEqualTo(1);
    }

    // ------------------------------------------------------------------ recent people with a matchId (rule 10)

    private List<String> recentEmails(Person caller, UUID matchId) throws Exception {
        JsonNode rows = json(mockMvc.perform(get(BASE + "/team-managers/recent-people?matchId={m}", w.club().getId(), matchId).with(as(caller)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        List<String> emails = new ArrayList<>();
        rows.forEach(r -> emails.add(r.get("email").asText()));
        return emails;
    }

    @Test
    void recentPeopleWithAMatchIdOffersPeopleAssignedAsScorersBeforeAndAClubWideManagerSeesThemAll() throws Exception {
        Person used = account("Una", "Used");
        scorer(used, match(w, hoursFromNow(-100)));

        List<String> emails = recentEmails(manager, m.getId());

        assertThat(emails).contains(used.getEmail());
    }

    @Test
    void aSectionScopedCallerSeesAScorerOfAMatchOfEitherOfTheirSectionsAndNotOneFromOtherSections() throws Exception {
        Derby d = derby();
        Section other = section(w.club(), "Social");
        Team social = team(w.club(), other, "Social XI");
        Match socialMatch = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(social.getId())
                .awayTeamName("X").seasonId(w.season().getId()).matchDate(hoursFromNow(-50)).venue("V").active(true).build());
        Person inHome = account("Hal", "Home"); // assigned on a Seniors-only match
        Person inAway = account("Abe", "Away");
        Person outside = account("Otto", "Outside");
        scorer(inHome, m); // Seniors only
        scorer(inAway, d.match()); // Seniors v Juniors derby
        scorer(outside, socialMatch);
        Person juniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, d.awaySection().getId());

        List<String> emails = recentEmails(juniorsCoordinator, d.match().getId());

        // the Seniors section is a side of this derby, so it is within reach for this match (rule 10 widens reach to both sides)
        assertThat(emails).contains(inAway.getEmail(), inHome.getEmail()).doesNotContain(outside.getEmail());
    }

    @Test
    void recentPeopleWithAMatchIdIsRefusedWithoutReachOrPermissionAndForAnotherClubsMatch() throws Exception {
        Section other = section(w.club(), "Social");
        Person socialCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Match foreign = match(world(), hoursFromNow(5));

        for (Person denied : List.of(socialCoordinator, viewer, account("No", "Grant"))) {
            mockMvc.perform(get(BASE + "/team-managers/recent-people?matchId={m}", w.club().getId(), m.getId()).with(as(denied)))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(get(BASE + "/team-managers/recent-people?matchId={m}", w.club().getId(), foreign.getId()).with(as(manager)))
                .andExpect(status().isNotFound());
    }
}
