package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueAffiliation;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.LeagueSource;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.service.KeycloakProvisioningService;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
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
 * docs/specs/164, the manager side {@code /api/v1/manage/clubs/{clubId}/...} through real HTTP and real Postgres. POST (and
 * PATCH, and DELETE of an unknown id) cannot sit in {@link PermissionMatrixIntegrationTest}'s table: a body that fails
 * validation is a 400 before the service decides, and the service picks SELECTION_MANAGE or TEAMS_EDIT by the assignment's
 * kind, so those are proven here with valid bodies. Keycloak is mocked, as in the other tests that provision accounts.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class TeamManagerAssignmentControllerIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String BASE = "/api/v1/manage/clubs/{clubId}";

    @MockitoBean private KeycloakProvisioningService keycloak;
    @Autowired private LeagueRepository leagueRepository;
    @Autowired private LeagueSeasonRepository leagueSeasonRepository;
    @Autowired private LeagueAffiliationRepository affiliationRepository;

    private World w;
    private Match m;
    private Person manager; // Manager role club-wide
    private Person existing; // a person with an account

    @BeforeEach
    void fixture() {
        w = world();
        m = match(w, hoursFromNow(48));
        manager = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        existing = account("Eve", "Existing");
    }

    private String matchBody(Person who, List<String> notes) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("email", who.getEmail());
        body.put("firstName", who.getFirstName());
        body.put("lastName", who.getLastName());
        body.put("kind", "MATCH");
        body.put("matchId", m.getId());
        if (notes != null) {
            body.put("notes", notes);
        }
        return objectMapper.writeValueAsString(body);
    }

    private String seasonBody(Person who) throws Exception {
        return objectMapper.writeValueAsString(Map.of("email", who.getEmail(), "firstName", who.getFirstName(),
                "lastName", who.getLastName(), "kind", "SEASON", "seasonId", w.season().getId()));
    }

    private ResultActions post(Person caller, String body) throws Exception {
        return mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(BASE + "/teams/{t}/team-managers", w.club().getId(), w.team().getId()).with(as(caller))
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    // ------------------------------------------------------------------ assign: permission per kind, with the right and wrong grants

    @Test
    void aManagerAssignsAnExistingAccountOnTheDayAndTheResultSaysNoInvitationWasNeeded() throws Exception {
        String response = post(manager, matchBody(existing, List.of("Meet at 8", "Toss at 9")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accountExisted").value(true))
                .andExpect(jsonPath("$.invitationSent").value(false))
                .andExpect(jsonPath("$.invitationFailed").value(false))
                .andExpect(jsonPath("$.assignment.kind").value("MATCH"))
                .andExpect(jsonPath("$.assignment.matchId").value(m.getId().toString()))
                .andExpect(jsonPath("$.assignment.active").value(true))
                .andExpect(jsonPath("$.assignment.name").value("Eve Existing"))
                .andReturn().getResponse().getContentAsString();

        assertThat(keys(json(response))).containsExactlyInAnyOrder("assignment", "accountExisted", "invitationSent", "invitationFailed");
        verify(keycloak, never()).provisionAccount(any());
        assertThat(assignmentRepository.findByTeamId(w.team().getId())).singleElement()
                .satisfies(a -> assertThat(a.getNotes()).isEqualTo("Meet at 8\nToss at 9"));
    }

    @Test
    void anUnknownEmailGetsExactlyOneInvitationAndAPersonRecord() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("email", "brand.new@example.com", "firstName", "Brand",
                "lastName", "New", "kind", "MATCH", "matchId", m.getId()));

        post(manager, body).andExpect(status().isCreated())
                .andExpect(jsonPath("$.accountExisted").value(false))
                .andExpect(jsonPath("$.invitationSent").value(true))
                .andExpect(jsonPath("$.assignment.invited").value(true));

        verify(keycloak, times(1)).provisionAccount(any());
        assertThat(personRepository.findByEmailIgnoreCase("brand.new@example.com")).isPresent();
    }

    @Test
    void aKeycloakFailureKeepsTheAssignmentAndSaysTheInvitationFailed() throws Exception {
        doThrow(new KeycloakProvisioningException("down", new RuntimeException("boom"))).when(keycloak).provisionAccount(any());
        String body = objectMapper.writeValueAsString(Map.of("email", "fail.case@example.com", "firstName", "Fail",
                "lastName", "Case", "kind", "MATCH", "matchId", m.getId()));

        post(manager, body).andExpect(status().isCreated()).andExpect(jsonPath("$.invitationFailed").value(true))
                .andExpect(jsonPath("$.invitationSent").value(false));

        assertThat(assignmentRepository.findByTeamId(w.team().getId())).hasSize(1);
    }

    @Test
    void onTheDayNeedsSelectionManageAndSeasonNeedsTeamsEditSoEachBuiltInRoleGetsTheRightAnswer() throws Exception {
        // Coordinator and Team Manager hold both permissions; Scorer and Viewer hold neither; a login with no grant holds nothing.
        Person coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        Person teamManagerRole = withRole(TEAM_MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        Person scorer = withRole(SCORER_ROLE, ScopeType.CLUB, w.club().getId());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");
        Person target = account("Tess", "Target");

        post(coordinator, matchBody(target, null)).andExpect(status().isCreated());
        post(coordinator, seasonBody(target)).andExpect(status().isCreated());
        post(teamManagerRole, matchBody(account("Tom", "Two"), null)).andExpect(status().isCreated());
        post(teamManagerRole, seasonBody(account("Tom", "Three"))).andExpect(status().isCreated());
        for (Person denied : List.of(scorer, viewer, nobody)) {
            post(denied, matchBody(account("Una", "Used"), null)).andExpect(status().isForbidden());
            post(denied, seasonBody(account("Una", "Season"))).andExpect(status().isForbidden());
        }
        post(manager, matchBody(account("Max", "Match"), null)).andExpect(status().isCreated());
    }

    @Test
    void aSectionGrantReachesOnlyTeamsInItsOwnSection() throws Exception {
        Section other = section(w.club(), "Juniors");
        com.cricketlegend.domain.Team otherTeam = team(w.club(), other, "U13");
        Person seniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, w.section().getId());
        Person juniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());
        Person target = account("Tess", "Target");

        post(seniorsCoordinator, matchBody(target, null)).andExpect(status().isCreated());
        post(juniorsCoordinator, matchBody(account("Wes", "Wrong"), null)).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/teams/{t}/team-managers", w.club().getId(), otherTeam.getId()).with(as(seniorsCoordinator)))
                .andExpect(status().isForbidden());
    }

    @Test
    void aTeamOrMatchOrSeasonOfAnotherClubIs404EvenForAManager() throws Exception {
        World elsewhere = world();
        Match foreignMatch = match(elsewhere, hoursFromNow(48));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(BASE + "/teams/{t}/team-managers", w.club().getId(), elsewhere.team().getId()).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content(matchBody(existing, null)))
                .andExpect(status().isNotFound());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(BASE + "/teams/{t}/team-managers", w.club().getId(), w.team().getId()).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", existing.getEmail(), "firstName", "Eve",
                                "lastName", "Existing", "kind", "MATCH", "matchId", foreignMatch.getId()))))
                .andExpect(status().isNotFound());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(BASE + "/teams/{t}/team-managers", w.club().getId(), w.team().getId()).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", existing.getEmail(), "firstName", "Eve",
                                "lastName", "Existing", "kind", "SEASON", "seasonId", elsewhere.season().getId()))))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(BASE + "/teams/{t}/team-managers", w.club().getId(), elsewhere.team().getId()).with(as(manager)))
                .andExpect(status().isNotFound());
        // an admin of the other club is refused at this club's URL
        Person elsewhereAdmin = withRole(MANAGER_ROLE, ScopeType.CLUB, elsewhere.club().getId());
        post(elsewhereAdmin, matchBody(existing, null)).andExpect(status().isForbidden());
    }

    @Test
    void invalidBodiesAre400AndNothingIsSaved() throws Exception {
        post(manager, "{\"email\":\"not-an-email\",\"firstName\":\"A\",\"lastName\":\"B\",\"kind\":\"MATCH\",\"matchId\":\"" + m.getId() + "\"}")
                .andExpect(status().isBadRequest());
        post(manager, "{\"email\":\"a@example.com\",\"firstName\":\"\",\"lastName\":\"B\",\"kind\":\"MATCH\",\"matchId\":\"" + m.getId() + "\"}")
                .andExpect(status().isBadRequest());
        post(manager, "{\"email\":\"a@example.com\",\"firstName\":\"A\",\"lastName\":\"B\"}").andExpect(status().isBadRequest());
        // a scope that does not match the kind
        post(manager, "{\"email\":\"a@example.com\",\"firstName\":\"A\",\"lastName\":\"B\",\"kind\":\"SEASON\",\"matchId\":\"" + m.getId() + "\"}")
                .andExpect(status().isBadRequest());
        // notes over the limits
        post(manager, matchBody(existing, java.util.Collections.nCopies(11, "a"))).andExpect(status().isBadRequest());
        post(manager, matchBody(existing, List.of("x".repeat(201)))).andExpect(status().isBadRequest());

        assertThat(assignmentRepository.findByTeamId(w.team().getId())).isEmpty();
    }

    @Test
    void aDuplicateIs409AndASuspendedPersonIs409() throws Exception {
        post(manager, matchBody(existing, null)).andExpect(status().isCreated());
        post(manager, matchBody(existing, null)).andExpect(status().isConflict());
        post(manager, seasonBody(existing)).andExpect(status().isCreated()); // another scope is a different assignment

        Person suspended = account("Sue", "Suspended");
        suspended.setStatus(PersonStatus.SUSPENDED);
        personRepository.save(suspended);
        post(manager, matchBody(suspended, null)).andExpect(status().isConflict());

        assertThat(assignmentRepository.findByTeamId(w.team().getId())).hasSize(2);
    }

    @Test
    void theClubsTwentyInvitationsADayLimitIsA429ForTheTwentyFirstNewPerson() throws Exception {
        for (int i = 0; i < 20; i++) {
            Person p = account("Inv" + i, "Ited");
            TeamManagerAssignment a = assignMatch(w, p, m);
            a.setInvitationSentAt(Instant.now());
            assignmentRepository.save(a);
        }
        String body = objectMapper.writeValueAsString(Map.of("email", "one.too.many@example.com", "firstName", "One",
                "lastName", "TooMany", "kind", "MATCH", "matchId", m.getId()));

        post(manager, body).andExpect(status().isTooManyRequests());

        verify(keycloak, never()).provisionAccount(any());
        assertThat(personRepository.findByEmailIgnoreCase("one.too.many@example.com")).isEmpty();
    }

    // ------------------------------------------------------------------ list, notes and removal

    @Test
    void theListNeedsSelectionViewAndCarriesNoEmailPhoneOrNotes() throws Exception {
        post(manager, matchBody(existing, List.of("a secret note"))).andExpect(status().isCreated());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person scorer = withRole(SCORER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");

        String body = mockMvc.perform(get(BASE + "/teams/{t}/team-managers", w.club().getId(), w.team().getId()).with(as(viewer)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode rows = json(body);

        assertThat(rows).hasSize(1);
        assertThat(keys(rows.get(0))).containsExactlyInAnyOrder("id", "teamId", "name", "kind", "scopeLabel", "seasonId",
                "leagueSeasonId", "matchId", "invited", "active", "activeUntil", "self");
        assertThat(body).doesNotContain("a secret note").doesNotContain(existing.getEmail());
        for (Person denied : List.of(scorer, nobody)) {
            mockMvc.perform(get(BASE + "/teams/{t}/team-managers", w.club().getId(), w.team().getId()).with(as(denied)))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void notesAreReadAndReplacedAndClearedByWhoeverCouldAssignAndNeverByAViewer() throws Exception {
        String created = post(manager, matchBody(existing, List.of("one"))).andExpect(status().isCreated()).andReturn()
                .getResponse().getContentAsString();
        String id = json(created).get("assignment").get("id").asText();
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());

        mockMvc.perform(get(BASE + "/team-managers/{id}/notes", w.club().getId(), id).with(as(manager)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.notes[0]").value("one"))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("Cache-Control",
                        org.hamcrest.Matchers.containsString("no-store")));
        mockMvc.perform(patch(BASE + "/team-managers/{id}", w.club().getId(), id).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"notes\":[\"two\",\"\",\"three\"]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.notes.length()").value(2));
        mockMvc.perform(patch(BASE + "/team-managers/{id}", w.club().getId(), id).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"notes\":[]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.notes").isEmpty());
        mockMvc.perform(patch(BASE + "/team-managers/{id}", w.club().getId(), id).with(as(manager))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"notes\":[\"" + "x".repeat(201) + "\"]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get(BASE + "/team-managers/{id}/notes", w.club().getId(), id).with(as(viewer))).andExpect(status().isForbidden());
        mockMvc.perform(patch(BASE + "/team-managers/{id}", w.club().getId(), id).with(as(viewer))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"notes\":[\"x\"]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void removalNeedsThePermissionOfTheKindEndsAccessAtOnceAndMayRemoveTheCallersOwn() throws Exception {
        TeamManagerAssignment day = assignMatch(w, existing, m);
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        TeamManagerAssignment own = assignSeason(w, coordinator);

        mockMvc.perform(delete(BASE + "/team-managers/{id}", w.club().getId(), day.getId()).with(as(viewer))).andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + "/team-managers/{id}", w.club().getId(), day.getId()).with(as(coordinator))).andExpect(status().isNoContent());

        assertThat(assignmentRepository.findById(day.getId())).isEmpty();
        mockMvc.perform(delete(BASE + "/team-managers/{id}", w.club().getId(), own.getId()).with(as(coordinator))).andExpect(status().isNoContent());
        assertThat(assignmentRepository.findById(own.getId())).isEmpty();
        // access ended at once
        mockMvc.perform(get("/api/v1/me/team-manager/matches/{m}", m.getId()).with(as(existing))).andExpect(status().isNotFound());
        // unknown id and another club's id are 404
        mockMvc.perform(delete(BASE + "/team-managers/{id}", w.club().getId(), UUID.randomUUID()).with(as(manager))).andExpect(status().isNotFound());
        World elsewhere = world();
        TeamManagerAssignment foreign = assignMatch(elsewhere, existing, match(elsewhere, hoursFromNow(5)));
        mockMvc.perform(delete(BASE + "/team-managers/{id}", w.club().getId(), foreign.getId()).with(as(manager))).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ recent people (rule 22)

    @Test
    void recentPeopleListsClubManagersThenPeopleUsedBeforeAndIsRefusedWithoutAssignRights() throws Exception {
        Person used = account("Una", "Used");
        post(manager, matchBody(used, null)).andExpect(status().isCreated());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person scorer = withRole(SCORER_ROLE, ScopeType.CLUB, w.club().getId());
        Person coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");

        String body = mockMvc.perform(get(BASE + "/team-managers/recent-people", w.club().getId()).with(as(coordinator)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode rows = json(body);

        List<String> sources = new ArrayList<>();
        rows.forEach(r -> sources.add(r.get("source").asText()));
        assertThat(sources).contains("CLUB_MANAGER", "USED_BEFORE");
        assertThat(sources.indexOf("USED_BEFORE")).isGreaterThan(sources.lastIndexOf("CLUB_MANAGER"));
        assertThat(keys(rows.get(0))).containsExactlyInAnyOrder("firstName", "lastName", "email", "source");
        assertThat(rows).anySatisfy(r -> assertThat(r.get("email").asText()).isEqualTo(used.getEmail()));
        for (Person denied : List.of(viewer, scorer, nobody)) {
            mockMvc.perform(get(BASE + "/team-managers/recent-people", w.club().getId()).with(as(denied))).andExpect(status().isForbidden());
        }
        mockMvc.perform(get(BASE + "/team-managers/recent-people", w.club().getId())).andExpect(status().isUnauthorized());
    }

    @Test
    void recentPeopleNeverCrossesClubsAndSkipsSuspendedPeople() throws Exception {
        World elsewhere = world();
        Person theirs = account("Theo", "Theirs");
        assignMatch(elsewhere, theirs, match(elsewhere, hoursFromNow(5)));
        Person suspended = account("Sue", "Suspended");
        assignMatch(w, suspended, m);
        suspended.setStatus(PersonStatus.SUSPENDED);
        personRepository.save(suspended);
        Person fine = account("Fay", "Fine");
        assignMatch(w, fine, match(w, hoursFromNow(9)));

        JsonNode rows = json(mockMvc.perform(get(BASE + "/team-managers/recent-people", w.club().getId()).with(as(manager)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        List<String> emails = new ArrayList<>();
        rows.forEach(r -> emails.add(r.get("email").asText()));
        assertThat(emails).contains(fine.getEmail()).doesNotContain(theirs.getEmail(), suspended.getEmail());
    }

    // ------------------------------------------------------------------ Notes Used Before

    @Test
    void recentNotesOfferTextAndSameTeamOnlyAreRefusedWithoutAssignRightsAndNeverCrossClubs() throws Exception {
        post(manager, matchBody(account("Una", "Used"), List.of("Meet at 8", "Toss at 9"))).andExpect(status().isCreated());
        World elsewhere = world();
        assignMatch(elsewhere, account("Theo", "Theirs"), match(elsewhere, hoursFromNow(5)));
        Person coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");

        JsonNode rows = json(mockMvc.perform(get(BASE + "/team-managers/recent-notes?teamId={t}", w.club().getId(), w.team().getId())
                        .with(as(coordinator)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        assertThat(rows).hasSize(2);
        assertThat(keys(rows.get(0))).containsExactlyInAnyOrder("text", "sameTeam");
        assertThat(rows.get(0).get("sameTeam").asBoolean()).isTrue();
        List<String> texts = new ArrayList<>();
        rows.forEach(r -> texts.add(r.get("text").asText()));
        assertThat(texts).containsExactlyInAnyOrder("Meet at 8", "Toss at 9");
        for (Person denied : List.of(viewer, nobody)) {
            mockMvc.perform(get(BASE + "/team-managers/recent-notes", w.club().getId()).with(as(denied))).andExpect(status().isForbidden());
        }
        mockMvc.perform(get(BASE + "/team-managers/recent-notes", w.club().getId())).andExpect(status().isUnauthorized());
        mockMvc.perform(get(BASE + "/team-managers/recent-notes?teamId={t}", w.club().getId(), elsewhere.team().getId()).with(as(manager)))
                .andExpect(status().isNotFound());
    }

    @Test
    void recentNotesOfASectionGrantCoverOnlyItsOwnSection() throws Exception {
        Section other = section(w.club(), "Juniors");
        com.cricketlegend.domain.Team otherTeam = team(w.club(), other, "U13");
        Person juniorsCoordinator = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());
        post(manager, matchBody(account("Una", "Used"), List.of("Seniors only"))).andExpect(status().isCreated());

        JsonNode rows = json(mockMvc.perform(get(BASE + "/team-managers/recent-notes?teamId={t}", w.club().getId(), otherTeam.getId())
                        .with(as(juniorsCoordinator)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        assertThat(rows).isEmpty();
    }

    // ------------------------------------------------------------------ league options (needs TEAMS_EDIT)

    @Test
    void leagueOptionsListsTheLeaguesOfTheTeamInTheSeasonAndNeedsTeamsEdit() throws Exception {
        League league = leagueRepository.save(League.builder().clubId(w.club().getId()).name("Premier League")
                .source(LeagueSource.INTERNAL).maxPlayingXiSize(11).active(true).build());
        LeagueSeason ls = leagueSeasonRepository.save(LeagueSeason.builder().leagueId(league.getId()).seasonId(w.season().getId())
                .startDate(LocalDate.now().minusDays(10)).endDate(LocalDate.now().plusDays(50)).build());
        affiliationRepository.save(LeagueAffiliation.builder().leagueId(league.getId()).teamId(w.team().getId())
                .seasonId(w.season().getId()).build());
        Person coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        Person viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");

        mockMvc.perform(get(BASE + "/teams/{t}/team-manager-league-options?seasonId={s}", w.club().getId(), w.team().getId(), w.season().getId())
                        .with(as(coordinator)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].leagueName").value("Premier League"))
                .andExpect(jsonPath("$[0].leagueSeasonId").value(ls.getId().toString()))
                .andExpect(jsonPath("$[0].leagueId").value(league.getId().toString()));
        for (Person denied : List.of(viewer, nobody)) {
            mockMvc.perform(get(BASE + "/teams/{t}/team-manager-league-options?seasonId={s}", w.club().getId(), w.team().getId(), w.season().getId())
                            .with(as(denied)))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(get(BASE + "/teams/{t}/team-manager-league-options", w.club().getId(), w.team().getId()).with(as(coordinator)))
                .andExpect(status().isBadRequest()); // seasonId is required
        // a league assignment through the POST for that league season works, and an unaffiliated one is a 400
        post(coordinator, objectMapper.writeValueAsString(Map.of("email", existing.getEmail(), "firstName", "Eve", "lastName", "Existing",
                "kind", "LEAGUE", "leagueSeasonId", ls.getId()))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignment.scopeLabel").value(org.hamcrest.Matchers.startsWith("Premier League")));
    }

    @Test
    void aLeagueTheTeamDoesNotPlayInIsA400OnAssign() throws Exception {
        League league = leagueRepository.save(League.builder().clubId(w.club().getId()).name("Other League")
                .source(LeagueSource.INTERNAL).maxPlayingXiSize(11).active(true).build());
        LeagueSeason ls = leagueSeasonRepository.save(LeagueSeason.builder().leagueId(league.getId()).seasonId(w.season().getId())
                .startDate(LocalDate.now().minusDays(10)).endDate(LocalDate.now().plusDays(50)).build());

        post(manager, objectMapper.writeValueAsString(Map.of("email", existing.getEmail(), "firstName", "Eve", "lastName", "Existing",
                "kind", "LEAGUE", "leagueSeasonId", ls.getId()))).andExpect(status().isBadRequest());
    }
}
