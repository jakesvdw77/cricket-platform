package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamSquadMember;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * docs/specs/161-communication.md, Integration: the manager endpoints through real HTTP, the real services and real Postgres.
 * Not {@code @Transactional}: send and delete commit on their own, so a missing service-level {@code @Transactional} (the
 * recipients are written in a second statement) would show here.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
class MessageControllerIntegrationTest extends AbstractMessageControllerTest {

    private static final String BASE = "/api/v1/manage/clubs/{clubId}/messages";

    private Club club;
    private Section juniors;
    private Section u13;
    private Section seniors;
    private Team teamU13;
    private Team teamSeniors;
    private PlayerProfile pJuniors;
    private PlayerProfile p13;
    private PlayerProfile pSeniors;
    private PlayerProfile pInactive;
    private Own me; // tagged to U13, has a login
    private Person manager; // Manager club-wide

    @BeforeEach
    void setUp() {
        club = messagingClub();
        juniors = section(club, "Juniors");
        u13 = sectionRepository.save(Section.builder().clubId(club.getId()).parentSectionId(juniors.getId()).name("U13").active(true).build());
        seniors = section(club, "Seniors");
        teamU13 = teamRepository.save(Team.builder().clubId(club.getId()).sectionId(u13.getId()).name("Villagers U13 A").active(true).build());
        teamSeniors = teamRepository.save(Team.builder().clubId(club.getId()).sectionId(seniors.getId()).name("Villagers 1").active(true).build());
        pJuniors = playerIn("Joy", "Junior", juniors);
        p13 = playerIn("Tom", "Thirteen", u13);
        pSeniors = playerIn("Sid", "Senior", seniors);
        pInactive = playerIn("Ina", "Inactive", u13);
        pInactive.setActive(false);
        playerProfileRepository.save(pInactive);
        me = adultSelf(club);
        tag(me.profile(), u13);
        Season season = seasonRepository.save(Season.builder().clubId(club.getId()).label("Now")
                .startDate(LocalDate.now().minusMonths(1)).endDate(LocalDate.now().plusMonths(6)).active(true).build());
        squad(teamU13, season, p13);
        squad(teamU13, season, pInactive);
        squad(teamSeniors, season, pSeniors);
        manager = grant(MANAGER_ROLE, ScopeType.CLUB, club.getId());
    }

    private PlayerProfile playerIn(String first, String last, Section section) {
        PlayerProfile profile = profile(club, playerPerson(first, last, CHILD_DOB), null);
        tag(profile, section);
        return profile;
    }

    private int jersey;

    private void squad(Team team, Season season, PlayerProfile player) {
        squadMemberRepository.save(TeamSquadMember.builder().teamId(team.getId()).seasonId(season.getId())
                .playerProfileId(player.getId()).jerseyNumber(++jersey).build());
    }

    private String sendOk(Person who, com.fasterxml.jackson.databind.node.ObjectNode body) throws Exception {
        return JSON.readTree(send(who, club.getId(), body).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
                .get("id").asText();
    }

    private long messageRows() {
        return fixtures.messageCount(club.getId());
    }

    // ---------------------------------------------------------------- send: audiences reach exactly their players (AC 1)

    @Test
    void aClubWideManagerSendsToEachAudienceAndEachReachesExactlyThePlayersItResolvesTo() throws Exception {
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "Kit", "Whites please"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audienceType").value("CLUB"))
                .andExpect(jsonPath("$.audienceLabel").value("Whole club"))
                .andExpect(jsonPath("$.recipientCount").value(4)) // juniors, 13, seniors, me; the inactive player is not a recipient
                .andExpect(jsonPath("$.readCount").value(0))
                .andExpect(jsonPath("$.canDelete").value(true))
                .andExpect(jsonPath("$.sentByName").value("Casey Role"));
        send(manager, club.getId(), sendBody("SECTION", juniors.getId(), null, null, "Nets", "Tuesday"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audienceLabel").value("Section: Juniors"))
                .andExpect(jsonPath("$.recipientCount").value(3)); // the section and the U13 section beneath it
        send(manager, club.getId(), sendBody("SECTION", u13.getId(), null, null, "U13", "Hello"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recipientCount").value(2));
        send(manager, club.getId(), sendBody("TEAM", null, teamU13.getId(), null, "Match", "Saturday"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audienceLabel").value("Team: Villagers U13 A"))
                .andExpect(jsonPath("$.recipientCount").value(1)); // the current squad, minus the inactive member
        send(manager, club.getId(), sendBody("PLAYER", null, null, pSeniors.getId(), "Direct", "Hi"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audienceLabel").value("Player: Sid Senior"))
                .andExpect(jsonPath("$.recipientCount").value(1));
        assertThat(messageRows()).isEqualTo(5);
    }

    @Test
    void recipientRowsAreStoredOnePerPlayerAndTheListShowsReadByZeroOfThatMany() throws Exception {
        String id = sendOk(manager, sendBody("SECTION", juniors.getId(), null, null, "Nets", "Tuesday"));

        Long rows = jdbc.queryForObject("select count(*) from message_recipient where message_id = ?::uuid", Long.class, id);
        assertThat(rows).isEqualTo(3);
        mockMvc.perform(get(BASE, club.getId()).with(as(manager)))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(jsonPath("$.content[0].id").value(id))
                .andExpect(jsonPath("$.content[0].recipientCount").value(3))
                .andExpect(jsonPath("$.content[0].readCount").value(0))
                .andExpect(jsonPath("$.content[0].snippet").value("Tuesday"));
    }

    @Test
    void aPlayerAddedToTheTeamAfterTheSendDoesNotReceiveItAndAPlayerWhoLeavesKeepsIt() throws Exception {
        String id = sendOk(manager, sendBody("TEAM", null, teamU13.getId(), null, "Match", "Saturday"));
        Season season = seasonRepository.findByClubId(club.getId()).get(0);
        squad(teamU13, season, me.profile()); // joins later
        squadMemberRepository.findByTeamIdAndSeasonId(teamU13.getId(), season.getId()).stream()
                .filter(m -> m.getPlayerProfileId().equals(p13.getId())).forEach(squadMemberRepository::delete); // leaves

        JsonNode recipients = getJson(manager, BASE + "/{id}/recipients", club.getId(), id);
        assertThat(recipients.get("totalElements").asInt()).isEqualTo(1);
        assertThat(recipients.get("content").get(0).get("playerProfileId").asText()).isEqualTo(p13.getId().toString());
    }

    @Test
    void aTeamOfAClubWithNoSeasonAndASectionWithNobodyAreRefusedWithTheStandardMessageAndNothingIsWritten() throws Exception {
        Section empty = section(club, "Empty");
        Club noSeasons = messagingClub();
        Section s = section(noSeasons, "S");
        Team t = teamRepository.save(Team.builder().clubId(noSeasons.getId()).sectionId(s.getId()).name("T").active(true).build());
        Person otherManager = grant(MANAGER_ROLE, ScopeType.CLUB, noSeasons.getId());
        long before = messageRows();

        send(manager, club.getId(), sendBody("SECTION", empty.getId(), null, null, "S", "B"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("There is nobody to send this to"));
        send(otherManager, noSeasons.getId(), sendBody("TEAM", null, t.getId(), null, "S", "B"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("There is nobody to send this to"));

        assertThat(messageRows()).isEqualTo(before);
        assertThat(fixtures.messageCount(noSeasons.getId())).isZero();
    }

    @Test
    void anInactivePlayerAudienceIsRefused() throws Exception {
        send(manager, club.getId(), sendBody("PLAYER", null, null, pInactive.getId(), "S", "B"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("There is nobody to send this to"));
        assertThat(messageRows()).isZero();
    }

    // ---------------------------------------------------------------- send: plain text (AC 3)

    @Test
    void subjectAndMessageAreRequiredTrimmedAndLimitedAndAnythingElseIsABadRequest() throws Exception {
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "   ", "Body")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Subject is required"));
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "Subject", null)).andExpect(status().isBadRequest());
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "s".repeat(121), "Body")).andExpect(status().isBadRequest());
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "Subject", "b".repeat(2001))).andExpect(status().isBadRequest());
        send(manager, club.getId(), sendBody("SECTION", null, null, null, "Subject", "Body")).andExpect(status().isBadRequest());
        mockMvc.perform(post(BASE, club.getId()).with(as(manager)).contentType("application/json").content("{\"subject\":\"x\",\"body\":\"y\"}"))
                .andExpect(status().isBadRequest()); // no audience type
        assertThat(messageRows()).isZero();

        send(manager, club.getId(), sendBody("CLUB", null, null, null, "  " + "s".repeat(120) + " ", " " + "b".repeat(2000) + "\n"))
                .andExpect(status().isCreated());
    }

    @Test
    void markupAndUrlsAreStoredAndReturnedLiterally() throws Exception {
        String text = "<script>alert(1)</script>\nhttps://example.com **bold**";
        String id = sendOk(manager, sendBody("CLUB", null, null, null, "<b>Hi</b>", text));

        mockMvc.perform(get(BASE + "/{id}", club.getId(), id).with(as(manager)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subject").value("<b>Hi</b>"))
                .andExpect(jsonPath("$.body").value(text));
    }

    // ---------------------------------------------------------------- access: audiences and rule 5 (AC 2)

    @Test
    void aSectionManagerIsOfferedOnlyTheirAreaAndADirectCallToAnythingElseIs403() throws Exception {
        Person coordinator = grant(COORDINATOR_ROLE, ScopeType.SECTION, juniors.getId());

        mockMvc.perform(get(BASE + "/audiences", club.getId()).with(as(coordinator)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.club").value(false))
                .andExpect(jsonPath("$.sections.length()").value(2))
                .andExpect(jsonPath("$.sections[0].name").value("Juniors"))
                .andExpect(jsonPath("$.sections[1].name").value("U13"))
                .andExpect(jsonPath("$.teams.length()").value(1))
                .andExpect(jsonPath("$.teams[0].name").value("Villagers U13 A"))
                .andExpect(jsonPath("$.teams[0].sectionId").value(u13.getId().toString()));
        mockMvc.perform(get(BASE + "/audiences", club.getId()).with(as(manager)))
                .andExpect(jsonPath("$.club").value(true))
                .andExpect(jsonPath("$.sections.length()").value(3))
                .andExpect(jsonPath("$.teams.length()").value(2));

        send(coordinator, club.getId(), sendBody("CLUB", null, null, null, "S", "B")).andExpect(status().isForbidden());
        send(coordinator, club.getId(), sendBody("SECTION", seniors.getId(), null, null, "S", "B")).andExpect(status().isForbidden());
        send(coordinator, club.getId(), sendBody("TEAM", null, teamSeniors.getId(), null, "S", "B")).andExpect(status().isForbidden());
        send(coordinator, club.getId(), sendBody("PLAYER", null, null, pSeniors.getId(), "S", "B")).andExpect(status().isForbidden());
        assertThat(messageRows()).isZero();

        send(coordinator, club.getId(), sendBody("SECTION", juniors.getId(), null, null, "S", "B")).andExpect(status().isCreated());
        send(coordinator, club.getId(), sendBody("SECTION", u13.getId(), null, null, "S", "B")).andExpect(status().isCreated());
        send(coordinator, club.getId(), sendBody("TEAM", null, teamU13.getId(), null, "S", "B")).andExpect(status().isCreated());
        send(coordinator, club.getId(), sendBody("PLAYER", null, null, p13.getId(), "S", "B")).andExpect(status().isCreated());
        assertThat(messageRows()).isEqualTo(4);
    }

    @Test
    void aSectionNeedsToBelongToThisClubOrItIsNotFound() throws Exception {
        Club other = messagingClub();
        Section foreign = section(other, "Foreign");

        send(manager, club.getId(), sendBody("SECTION", foreign.getId(), null, null, "S", "B")).andExpect(status().isNotFound());
        send(manager, club.getId(), sendBody("PLAYER", null, null, UUID.randomUUID(), "S", "B")).andExpect(status().isNotFound());
    }

    @Test
    void teamManagerMaySendWhileViewerAndScorerMayNot() throws Exception {
        Person teamManager = grant(TEAM_MANAGER_ROLE, ScopeType.SECTION, u13.getId());
        Person viewer = grant(VIEWER_ROLE, ScopeType.CLUB, club.getId());
        Person scorer = grant(SCORER_ROLE, ScopeType.CLUB, club.getId());
        String existing = sendOk(manager, sendBody("CLUB", null, null, null, "Existing", "B"));

        send(teamManager, club.getId(), sendBody("SECTION", u13.getId(), null, null, "S", "B")).andExpect(status().isCreated());
        send(viewer, club.getId(), sendBody("CLUB", null, null, null, "S", "B")).andExpect(status().isForbidden());
        send(scorer, club.getId(), sendBody("CLUB", null, null, null, "S", "B")).andExpect(status().isForbidden());

        mockMvc.perform(get(BASE, club.getId()).with(as(viewer))).andExpect(status().isOk());
        mockMvc.perform(get(BASE + "/{id}", club.getId(), existing).with(as(viewer))).andExpect(status().isOk());
        mockMvc.perform(get(BASE + "/audiences", club.getId()).with(as(viewer))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE, club.getId()).with(as(scorer))).andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), existing).with(as(viewer))).andExpect(status().isForbidden());
    }

    // ---------------------------------------------------------------- visibility (rule 6, AC 10)

    @Test
    void aSectionManagerSeesClubMessagesAndMessagesInTheirAreaOnlyAndAnythingElseIsA404() throws Exception {
        Person coordinator = grant(COORDINATOR_ROLE, ScopeType.SECTION, juniors.getId());
        String clubWide = sendOk(manager, sendBody("CLUB", null, null, null, "club-wide", "B"));
        String u13Message = sendOk(manager, sendBody("SECTION", u13.getId(), null, null, "u13-message", "B"));
        String teamMessage = sendOk(manager, sendBody("TEAM", null, teamU13.getId(), null, "u13-team", "B"));
        String seniorsMessage = sendOk(manager, sendBody("SECTION", seniors.getId(), null, null, "seniors-message", "B"));
        String seniorsPlayer = sendOk(manager, sendBody("PLAYER", null, null, pSeniors.getId(), "seniors-player", "B"));

        JsonNode list = getJson(coordinator, BASE, club.getId());
        List<String> subjects = new ArrayList<>();
        list.get("content").forEach(n -> subjects.add(n.get("subject").asText()));
        assertThat(subjects).containsExactlyInAnyOrder("club-wide", "u13-message", "u13-team");
        assertThat(list.get("totalElements").asInt()).isEqualTo(3);

        mockMvc.perform(get(BASE + "/{id}", club.getId(), clubWide).with(as(coordinator))).andExpect(status().isOk());
        mockMvc.perform(get(BASE + "/{id}", club.getId(), u13Message).with(as(coordinator))).andExpect(status().isOk());
        for (String hidden : List.of(seniorsMessage, seniorsPlayer)) {
            mockMvc.perform(get(BASE + "/{id}", club.getId(), hidden).with(as(coordinator))).andExpect(status().isNotFound());
            mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), hidden).with(as(coordinator))).andExpect(status().isNotFound());
            mockMvc.perform(delete(BASE + "/{id}", club.getId(), hidden).with(as(coordinator))).andExpect(status().isNotFound());
        }
        assertThat(teamMessage).isNotBlank();
    }

    @Test
    void aMessageOfAnotherClubIsNeverReturnedAndAManagerOfAnotherClubIsRefused() throws Exception {
        String id = sendOk(manager, sendBody("CLUB", null, null, null, "Ours", "B"));
        Club other = messagingClub();
        Person otherManager = grant(MANAGER_ROLE, ScopeType.CLUB, other.getId());

        mockMvc.perform(get(BASE, club.getId()).with(as(otherManager))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/{id}", club.getId(), id).with(as(otherManager))).andExpect(status().isForbidden());
        // through their own club's path the id simply does not exist
        mockMvc.perform(get(BASE + "/{id}", other.getId(), id).with(as(otherManager))).andExpect(status().isNotFound());
        mockMvc.perform(delete(BASE + "/{id}", other.getId(), id).with(as(otherManager))).andExpect(status().isNotFound());
        mockMvc.perform(get(BASE, other.getId()).with(as(otherManager))).andExpect(jsonPath("$.totalElements").value(0));
    }

    // ---------------------------------------------------------------- read by (rule 4)

    @Test
    void whenAPlayerOpensTheMessageTheManagerCountRisesByOneAndTheRecipientsListFiltersByStatus() throws Exception {
        String id = sendOk(manager, sendBody("SECTION", u13.getId(), null, null, "U13", "Hello"));

        mockMvc.perform(post("/api/v1/me/players/{k}/messages/{id}/read", me.key(), id).with(as(me.person())))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/api/v1/me/players/{k}/messages/{id}/read", me.key(), id).with(as(me.person())))
                .andExpect(status().isNoContent()); // again changes nothing

        mockMvc.perform(get(BASE, club.getId()).with(as(manager)))
                .andExpect(jsonPath("$.content[0].recipientCount").value(2))
                .andExpect(jsonPath("$.content[0].readCount").value(1));
        mockMvc.perform(get(BASE + "/{id}", club.getId(), id).with(as(manager)))
                .andExpect(jsonPath("$.readCount").value(1))
                .andExpect(jsonPath("$.body").value("Hello"));
        mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), id).param("status", "read").with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].playerName").value("Own Player"))
                .andExpect(jsonPath("$.content[0].read").value(true))
                .andExpect(jsonPath("$.content[0].readAt").exists());
        mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), id).param("status", "unread").with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].playerName").value("Tom Thirteen"))
                .andExpect(jsonPath("$.content[0].read").value(false))
                .andExpect(jsonPath("$.content[0].readAt").doesNotExist());
        mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), id).with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].playerName").value("Own Player")); // sorted by last name: Player before Thirteen
        mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), id).param("status", "bogus").with(as(manager)))
                .andExpect(status().isBadRequest());
    }

    // ---------------------------------------------------------------- delete (rule 7, AC 9)

    @Test
    void deletingIsSoftHidesTheMessageEverywhereAndASecondDeleteIsA404() throws Exception {
        String id = sendOk(manager, sendBody("SECTION", u13.getId(), null, null, "U13", "Hello"));
        mockMvc.perform(get("/api/v1/me/players/{k}/messages/summary", me.key()).with(as(me.person())))
                .andExpect(jsonPath("$.unreadCount").value(1));

        mockMvc.perform(delete(BASE + "/{id}", club.getId(), id).with(as(manager))).andExpect(status().isNoContent());

        mockMvc.perform(get(BASE + "/{id}", club.getId(), id).with(as(manager))).andExpect(status().isNotFound());
        mockMvc.perform(get(BASE + "/{id}/recipients", club.getId(), id).with(as(manager))).andExpect(status().isNotFound());
        mockMvc.perform(get(BASE, club.getId()).with(as(manager))).andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), id).with(as(manager))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/players/{k}/messages/summary", me.key()).with(as(me.person())))
                .andExpect(jsonPath("$.unreadCount").value(0));
        mockMvc.perform(get("/api/v1/me/players/{k}/messages", me.key()).param("scope", "history").with(as(me.person())))
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/v1/me/players/{k}/messages/{id}", me.key(), id).with(as(me.person()))).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/me/players/{k}/messages/{id}/read", me.key(), id).with(as(me.person()))).andExpect(status().isNotFound());
        // the rows stay for audit
        assertThat(jdbc.queryForObject("select count(*) from message_recipient where message_id = ?::uuid", Long.class, id)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select deleted_by_person_id from message where id = ?::uuid", UUID.class, id)).isEqualTo(manager.getId());
    }

    @Test
    void aSectionManagerCannotDeleteAClubMessageTheyDidNotSendButCanDeleteInTheirAreaAndTheirOwn() throws Exception {
        Person coordinator = grant(COORDINATOR_ROLE, ScopeType.SECTION, juniors.getId());
        String clubWide = sendOk(manager, sendBody("CLUB", null, null, null, "club-wide", "B"));
        String inArea = sendOk(manager, sendBody("SECTION", u13.getId(), null, null, "in-area", "B"));
        String own = sendOk(coordinator, sendBody("SECTION", juniors.getId(), null, null, "own", "B"));

        JsonNode list = getJson(coordinator, BASE, club.getId());
        for (JsonNode row : list.get("content")) {
            assertThat(row.get("canDelete").asBoolean()).as(row.get("subject").asText()).isEqualTo(!row.get("subject").asText().equals("club-wide"));
        }
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), clubWide).with(as(coordinator))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/{id}", club.getId(), clubWide).with(as(coordinator))).andExpect(status().isOk());
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), inArea).with(as(coordinator))).andExpect(status().isNoContent());
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), own).with(as(coordinator))).andExpect(status().isNoContent());
        mockMvc.perform(delete(BASE + "/{id}", club.getId(), clubWide).with(as(manager))).andExpect(status().isNoContent());
    }

    // ---------------------------------------------------------------- server paging (AC 11)

    private void seed(int count) {
        Instant start = Instant.now().minus(count + 1L, ChronoUnit.MINUTES);
        for (int i = 1; i <= count; i++) {
            fixtures.clubMessage(club.getId(), manager.getId(), String.format("m-%02d", i), start.plus(i, ChronoUnit.MINUTES));
        }
    }

    @Test
    void pageTwoOfFortyFiveIsRowsTwentyOneToFortyAndTheLastPageHoldsTheRest() throws Exception {
        seed(45);

        mockMvc.perform(get(BASE, club.getId()).param("page", "1").with(as(manager)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.number").value(1))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(45))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.content[0].subject").value("m-25"))
                .andExpect(jsonPath("$.content[19].subject").value("m-06"));
        mockMvc.perform(get(BASE, club.getId()).param("page", "2").with(as(manager)))
                .andExpect(jsonPath("$.content.length()").value(5));
        mockMvc.perform(get(BASE, club.getId()).with(as(manager)))
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.content[0].subject").value("m-45"));
    }

    @Test
    void aSizeAboveFiftyIsCappedAndASillyPageOrSizeNeverBreaksTheResponse() throws Exception {
        seed(55);

        mockMvc.perform(get(BASE, club.getId()).param("size", "500").with(as(manager)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(50))
                .andExpect(jsonPath("$.content.length()").value(50))
                .andExpect(jsonPath("$.totalElements").value(55));
        mockMvc.perform(get(BASE, club.getId()).param("page", "-4").param("size", "0").with(as(manager)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.size").value(20));
    }

    @Test
    void audienceTypeAndSearchFiltersApplyInTheQueryAndKeepTheTotalsHonest() throws Exception {
        sendOk(manager, sendBody("CLUB", null, null, null, "100% Kit", "B"));
        sendOk(manager, sendBody("CLUB", null, null, null, "1000 Kit", "B"));
        sendOk(manager, sendBody("SECTION", u13.getId(), null, null, "Nets", "B"));

        mockMvc.perform(get(BASE, club.getId()).param("audienceType", "SECTION").with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].subject").value("Nets"));
        mockMvc.perform(get(BASE, club.getId()).param("q", "100%").with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].subject").value("100% Kit"));
        mockMvc.perform(get(BASE, club.getId()).param("q", "KIT").param("audienceType", "CLUB").with(as(manager)))
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get(BASE, club.getId()).param("audienceType", "NOPE").with(as(manager)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void everyListResponseIsNotCacheable() throws Exception {
        String id = sendOk(manager, sendBody("CLUB", null, null, null, "S", "B"));

        for (String path : List.of(BASE, BASE + "/audiences", BASE + "/" + id, BASE + "/" + id + "/recipients")) {
            mockMvc.perform(get(path, club.getId()).with(as(manager)))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", containsString("no-store")));
        }
    }
}
