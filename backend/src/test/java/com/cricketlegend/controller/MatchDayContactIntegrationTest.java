package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.LinkGrantedVia;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.service.support.LinkPresets;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/172 Test Plan, integration tier: the match-day contact over real HTTP and Postgres. The names appear in the match
 * detail only for a selected held player inside the window; the number is never in the match detail or the matches list and
 * only comes from the separate read, which answers the same 404 for everything outside the rule and 403 when the Schedule
 * switch is off; a follower never reaches either.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MatchDayContactIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String PHONE = "0821110000";

    private World w;
    private PlayerProfile kid;
    private Person parent;
    private PersonLink parentLink;
    private Person manager;

    @BeforeEach
    void fixture() {
        w = world();
        kid = junior(w, "Kim", "Kid", "0832222222", "Karen Kid", "0843333333");
        squad(w, w.team(), kid);
        parent = account("Pat", "Parent");
        Person kidPerson = personRepository.findById(kid.getPersonId()).orElseThrow();
        parentLink = link(parent, kidPerson, w.club(), true);
        manager = account("Tim", "Surnamefoo");
        manager.setPhone(PHONE);
        personRepository.save(manager);
    }

    /** A match of the kid's team announced with the kid in it, with the manager assigned to it. */
    private Match selectedMatch(Instant when) {
        Match m = match(w, when);
        side(m, w.team(), true, true, kid);
        assignMatch(w, manager, m);
        return m;
    }

    private String detailUrl(Match m) {
        return "/api/v1/me/players/" + parentLink.getId() + "/matches/" + m.getId();
    }

    private String numberUrl(Match m, UUID managerId) {
        return detailUrl(m) + "/match-day-contact/" + managerId;
    }

    private JsonNode detail(Match m) throws Exception {
        return json(mockMvc.perform(get(detailUrl(m)).with(as(parent))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void aSelectedPlayerInsideTheWindowSeesTheManagersNameAndRoleButNeverTheNumberInTheDetailOrTheList() throws Exception {
        Match m = selectedMatch(hoursFromNow(1));

        String detailRaw = mockMvc.perform(get(detailUrl(m)).with(as(parent))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode contacts = json(detailRaw).get("matchDayContacts");
        assertThat(contacts).hasSize(1);
        assertThat(keys(contacts.get(0))).containsExactlyInAnyOrder("managerId", "firstName", "role");
        assertThat(contacts.get(0).get("firstName").asText()).isEqualTo("Tim");
        assertThat(contacts.get(0).get("role").asText()).isEqualTo("Team Manager");
        assertThat(contacts.get(0).get("managerId").asText()).isEqualTo(manager.getId().toString());
        assertThat(detailRaw).doesNotContain(PHONE).doesNotContain("Surnamefoo"); // no number, no surname
        assertThat(allFieldNames(json(detailRaw))).noneMatch(n -> n.toLowerCase().contains("phone"));

        String listRaw = mockMvc.perform(get("/api/v1/me/players/" + parentLink.getId() + "/matches").with(as(parent)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(listRaw).doesNotContain(PHONE).doesNotContain(manager.getId().toString());
        assertThat(allFieldNames(json(listRaw))).noneMatch(n -> n.toLowerCase().contains("phone") || n.equals("matchDayContacts"));
    }

    @Test
    void theSeparateReadReturnsTheFirstNameAndNumberWithNoStoreAndNothingElse() throws Exception {
        Match m = selectedMatch(hoursFromNow(1));

        String raw = mockMvc.perform(get(numberUrl(m, manager.getId())).with(as(parent))).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("private")))
                .andReturn().getResponse().getContentAsString();

        JsonNode node = json(raw);
        assertThat(keys(node)).containsExactlyInAnyOrder("firstName", "phone");
        assertThat(node.get("firstName").asText()).isEqualTo("Tim");
        assertThat(node.get("phone").asText()).isEqualTo(PHONE);
        assertThat(raw).doesNotContain("Surnamefoo").doesNotContain(manager.getId().toString());
    }

    @Test
    void beforeTheEveningBeforeAndAfterTheManagersAccessEndsThereAreNoNamesAndTheSameNotFoundForTheNumber() throws Exception {
        Match early = selectedMatch(hoursFromNow(24 * 4)); // days away: before 18:00 the evening before
        Match late = selectedMatch(hoursFromNow(-25)); // the club's 24 hours after the start have passed

        for (Match m : new Match[] {early, late}) {
            assertThat(detail(m).get("matchDayContacts")).isEmpty();
            mockMvc.perform(get(numberUrl(m, manager.getId())).with(as(parent))).andExpect(status().isNotFound());
        }
    }

    @Test
    void theClubsAccessHoursMoveTheClosingTime() throws Exception {
        clubHours(w, 6);
        Match endedAtSix = selectedMatch(hoursFromNow(-7));
        Match stillOpen = selectedMatch(hoursFromNow(-5));

        mockMvc.perform(get(numberUrl(endedAtSix, manager.getId())).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get(numberUrl(stillOpen, manager.getId())).with(as(parent))).andExpect(status().isOk());
    }

    @Test
    void aCancelledMatchAnUnannouncedSideAndAPlayerNotInTheXiOfferNothing() throws Exception {
        Match cancelled = cancelled(w, hoursFromNow(1));
        side(cancelled, w.team(), true, true, kid);
        assignMatch(w, manager, cancelled);

        Match unannounced = match(w, hoursFromNow(1));
        side(unannounced, w.team(), false, true, kid);
        assignMatch(w, manager, unannounced);

        Match notPicked = match(w, hoursFromNow(1));
        PlayerProfile other = adult(w, "Ann", "Alpha", "0821111111", 7);
        squad(w, w.team(), other);
        side(notPicked, w.team(), true, true, other);
        assignMatch(w, manager, notPicked);

        for (Match m : new Match[] {unannounced, notPicked}) {
            assertThat(detail(m).get("matchDayContacts")).as("detail").isEmpty();
            mockMvc.perform(get(numberUrl(m, manager.getId())).with(as(parent))).andExpect(status().isNotFound());
        }
        // a cancelled match may no longer be listed in detail; either way the number is never given
        mockMvc.perform(get(numberUrl(cancelled, manager.getId())).with(as(parent))).andExpect(status().isNotFound());
    }

    @Test
    void aManagerWithABlankOrMissingPhoneIsNeitherNamedNorReadable() throws Exception {
        Person blank = account("Bea", "Blank");
        blank.setPhone("   ");
        personRepository.save(blank);
        Person none = account("Nat", "None");
        Match m = match(w, hoursFromNow(1));
        side(m, w.team(), true, true, kid);
        assignMatch(w, blank, m);
        assignMatch(w, none, m);

        assertThat(detail(m).get("matchDayContacts")).isEmpty();
        mockMvc.perform(get(numberUrl(m, blank.getId())).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get(numberUrl(m, none.getId())).with(as(parent))).andExpect(status().isNotFound());
    }

    @Test
    void aStandingSeasonAssignmentAlsoCountsButAManagerOfAnotherTeamOrMatchDoesNot() throws Exception {
        Match m = match(w, hoursFromNow(1));
        side(m, w.team(), true, true, kid);
        assignSeason(w, manager);
        Person stranger = account("Sam", "Stranger");
        stranger.setPhone("0829990000");
        personRepository.save(stranger);
        Match elsewhere = match(w, hoursFromNow(1));
        assignMatch(w, stranger, elsewhere);

        assertThat(detail(m).get("matchDayContacts")).hasSize(1);
        mockMvc.perform(get(numberUrl(m, manager.getId())).with(as(parent))).andExpect(status().isOk());
        mockMvc.perform(get(numberUrl(m, stranger.getId())).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get(numberUrl(m, UUID.randomUUID())).with(as(parent))).andExpect(status().isNotFound());
    }

    @Test
    void anotherPlayersKeyAnotherClubsMatchAndAnUnheldKeyAreNotFound() throws Exception {
        Match m = selectedMatch(hoursFromNow(1));
        Person stranger = account("Sid", "Stranger");

        mockMvc.perform(get(numberUrl(m, manager.getId())).with(as(stranger))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/players/self:" + UUID.randomUUID() + "/matches/" + m.getId() + "/match-day-contact/" + manager.getId())
                .with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/players/" + parentLink.getId() + "/matches/" + UUID.randomUUID() + "/match-day-contact/" + manager.getId())
                .with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get(numberUrl(m, manager.getId()))).andExpect(status().isUnauthorized());
    }

    @Test
    void withTheScheduleSwitchOffTheDetailAndTheNumberAreRefusedButTheHeaderIsNot() throws Exception {
        Match m = selectedMatch(hoursFromNow(1));
        Person other = account("Cam", "Contact");
        PersonLink otherLink = personLinkRepository.save(PersonLink.builder().accountPersonId(other.getId())
                .subjectPersonId(kid.getPersonId()).clubId(w.club().getId()).status(PersonLinkStatus.ACTIVE)
                .grantedVia(LinkGrantedVia.AGENT_INVITE).canSchedule(false).build());
        String base = "/api/v1/me/players/" + otherLink.getId();

        mockMvc.perform(get(base).with(as(other))).andExpect(status().isOk()).andExpect(jsonPath("$.canViewSchedule").value(false));
        mockMvc.perform(get(base + "/matches/" + m.getId()).with(as(other))).andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/matches").with(as(other))).andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/matches/" + m.getId() + "/match-day-contact/" + manager.getId()).with(as(other)))
                .andExpect(status().isForbidden());
    }

    @Test
    void aFollowerNeverReachesTheMatchDetailOrTheNumber() throws Exception {
        Match m = selectedMatch(hoursFromNow(1));
        Person fan = account("Fran", "Fan");
        PersonLink follow = PersonLink.builder().accountPersonId(fan.getId()).subjectPersonId(kid.getPersonId()).clubId(null)
                .status(PersonLinkStatus.ACTIVE).level(PersonLinkLevel.FOLLOWER).grantedVia(LinkGrantedVia.AGENT_INVITE).build();
        LinkPresets.applyFollower(follow);
        follow = personLinkRepository.save(follow);

        for (String base : new String[] {"/api/v1/me/players/" + follow.getId(), "/api/v1/me/players/" + parentLink.getId()}) {
            mockMvc.perform(get(base + "/matches/" + m.getId()).with(as(fan))).andExpect(status().isNotFound());
            mockMvc.perform(get(base + "/matches/" + m.getId() + "/match-day-contact/" + manager.getId()).with(as(fan)))
                    .andExpect(status().isNotFound());
        }
        mockMvc.perform(get("/api/v1/me/following/" + follow.getId() + "/matches").with(as(fan))).andExpect(status().isNotFound());
    }
}
