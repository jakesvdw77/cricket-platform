package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * docs/specs/161-communication.md, Integration: the Hub endpoints of one held player through real HTTP. Authorised only by
 * {@code MyPlayerAccess} (own key, linked key, a foreign key is 404, a suspended account is 403), server paging, read per
 * player, and the audience labels the Hub shows. Not {@code @Transactional}, so a missing service-level transaction on the
 * modifying queries would show.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
class MePlayerMessagesIntegrationTest extends AbstractMessageControllerTest {

    private static final String BASE = "/api/v1/me/players/{k}/messages";

    private Club club;
    private Section u13;
    private Own me; // an adult player with their own login
    private Person parent; // linked to the child
    private Person secondParent; // also linked to the child
    private Person childPerson;
    private PlayerProfile child;
    private String childKey; // the parent's link id
    private String secondParentKey;
    private Person manager;

    @BeforeEach
    void setUp() {
        club = messagingClub();
        u13 = section(club, "U13");
        me = adultSelf(club);
        tag(me.profile(), u13);
        childPerson = playerPerson("Casey", "Child", JUNIOR_DOB);
        child = profile(club, childPerson, null);
        tag(child, u13);
        parent = account("Pat", "Parent");
        secondParent = account("Sam", "Second");
        PersonLink first = link(parent, childPerson, club, true);
        PersonLink second = link(secondParent, childPerson, club, false);
        childKey = first.getId().toString();
        secondParentKey = second.getId().toString();
        manager = grant(MANAGER_ROLE, ScopeType.CLUB, club.getId());
    }

    private Instant ago(long minutes) {
        return Instant.now().minus(minutes, ChronoUnit.MINUTES);
    }

    private Message toChild(String subject, long minutesAgo, Instant readAt) {
        Message m = fixtures.clubMessage(club.getId(), manager.getId(), subject, ago(minutesAgo));
        fixtures.recipient(m, child.getId(), readAt);
        return m;
    }

    private Message toMe(String subject, long minutesAgo, Instant readAt) {
        Message m = fixtures.clubMessage(club.getId(), manager.getId(), subject, ago(minutesAgo));
        fixtures.recipient(m, me.profile().getId(), readAt);
        return m;
    }

    private MockHttpServletRequestBuilder list(String key) {
        return get(BASE, key);
    }

    // ---------------------------------------------------------------- who may read: MyPlayerAccess (rule 8)

    @Test
    void aPlayerReadsTheirOwnMessagesThroughTheirOwnKeyAndAParentThroughTheLinkKey() throws Exception {
        toMe("For me", 10, null);
        toChild("For the child", 20, null);

        mockMvc.perform(list(me.key()).with(as(me.person())))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].subject").value("For me"));
        mockMvc.perform(list(childKey).with(as(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].subject").value("For the child"))
                .andExpect(jsonPath("$.content[0].read").value(false));
        mockMvc.perform(list(secondParentKey).with(as(secondParent)))
                .andExpect(jsonPath("$.content[0].subject").value("For the child"));
    }

    @Test
    void aKeyTheCallerDoesNotHoldIsA404OnEveryEndpointAndNothingIsRevealedOrChanged() throws Exception {
        Message mine = toMe("Private", 10, null);
        Club otherClub = messagingClub();
        Own stranger = adultSelf(otherClub);

        for (String key : new String[] {me.key(), childKey, "garbage", "self:" + UUID.randomUUID(), UUID.randomUUID().toString()}) {
            mockMvc.perform(list(key).with(as(stranger.person()))).andExpect(status().isNotFound());
            mockMvc.perform(get(BASE + "/summary", key).with(as(stranger.person()))).andExpect(status().isNotFound());
            mockMvc.perform(get(BASE + "/{id}", key, mine.getId()).with(as(stranger.person()))).andExpect(status().isNotFound());
            mockMvc.perform(post(BASE + "/{id}/read", key, mine.getId()).with(as(stranger.person()))).andExpect(status().isNotFound());
            mockMvc.perform(post(BASE + "/read-all", key).with(as(stranger.person()))).andExpect(status().isNotFound());
        }
        // the parent does not hold the adult player's own key either
        mockMvc.perform(list(me.key()).with(as(parent))).andExpect(status().isNotFound());
        assertThat(recipientRepository.countUnread(me.profile().getId())).isEqualTo(1);
    }

    @Test
    void aMessageToAnotherPlayerIsA404EvenOnAKeyTheCallerHolds() throws Exception {
        Message theirs = toChild("Child only", 10, null);

        mockMvc.perform(get(BASE + "/{id}", me.key(), theirs.getId()).with(as(me.person()))).andExpect(status().isNotFound());
        mockMvc.perform(post(BASE + "/{id}/read", me.key(), theirs.getId()).with(as(me.person()))).andExpect(status().isNotFound());
        mockMvc.perform(get(BASE + "/{id}", me.key(), UUID.randomUUID()).with(as(me.person()))).andExpect(status().isNotFound());
        assertThat(recipientRepository.countUnread(child.getId())).isEqualTo(1);
    }

    @Test
    void aSuspendedAccountIsRefusedWith403OnEveryEndpoint() throws Exception {
        Message m = toMe("Hello", 10, null);
        jdbc.update("update person set status = 'SUSPENDED' where id = ?", me.person().getId());

        mockMvc.perform(list(me.key()).with(as(me.person()))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/summary", me.key()).with(as(me.person()))).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE + "/{id}", me.key(), m.getId()).with(as(me.person()))).andExpect(status().isForbidden());
        mockMvc.perform(post(BASE + "/{id}/read", me.key(), m.getId()).with(as(me.person()))).andExpect(status().isForbidden());
        mockMvc.perform(post(BASE + "/read-all", me.key()).with(as(me.person()))).andExpect(status().isForbidden());
        assertThat(recipientRepository.countUnread(me.profile().getId())).isEqualTo(1);
    }

    // ---------------------------------------------------------------- scope, search, paging

    @Test
    void recentIsUnreadOfAnyAgePlusTheLastThirtyDaysAndHistoryIsEverythingNewestFirst() throws Exception {
        long day = 60L * 24;
        toChild("old-unread", 60 * day, null);
        toChild("old-read", 50 * day, ago(49 * day));
        toChild("recent-read", 5 * day, ago(4 * day));
        toChild("recent-unread", day, null);

        mockMvc.perform(list(childKey).with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].subject").value("recent-unread"))
                .andExpect(jsonPath("$.content[1].subject").value("recent-read"))
                .andExpect(jsonPath("$.content[2].subject").value("old-unread"));
        mockMvc.perform(list(childKey).param("scope", "recent").with(as(parent))).andExpect(jsonPath("$.totalElements").value(3));
        mockMvc.perform(list(childKey).param("scope", "history").with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.content[3].subject").value("old-unread"))
                .andExpect(jsonPath("$.content[2].read").value(true));
    }

    @Test
    void anUnknownScopeAndATooLongSearchAreBadRequests() throws Exception {
        mockMvc.perform(list(childKey).param("scope", "all").with(as(parent))).andExpect(status().isBadRequest());
        mockMvc.perform(list(childKey).param("scope", "history").param("q", "x".repeat(101)).with(as(parent))).andExpect(status().isBadRequest());
        mockMvc.perform(list(childKey).param("scope", "history").param("q", "x".repeat(100)).with(as(parent))).andExpect(status().isOk());
    }

    @Test
    void historySearchMatchesSubjectOrBodyLiterallyAndCaseInsensitively() throws Exception {
        fixtures.recipient(fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "Kit 100% day", "Whites", ago(5)), child.getId(), null);
        fixtures.recipient(fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "Nets", "Bring a Box_please", ago(6)), child.getId(), null);
        fixtures.recipient(fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "1000 other", "x", ago(7)), child.getId(), null);

        mockMvc.perform(list(childKey).param("scope", "history").param("q", "100%").with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].subject").value("Kit 100% day"));
        mockMvc.perform(list(childKey).param("scope", "history").param("q", "BOX_PLEASE").with(as(parent)))
                .andExpect(jsonPath("$.content[0].subject").value("Nets"));
        mockMvc.perform(list(childKey).param("scope", "history").param("q", "box please").with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(list(childKey).param("scope", "history").param("q", "WHITES").with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void pageTwoOfFortyFiveIsRowsTwentyOneToFortyAndASizeAboveFiftyIsCapped() throws Exception {
        Instant start = ago(50);
        for (int i = 1; i <= 45; i++) {
            Message m = fixtures.clubMessage(club.getId(), manager.getId(), String.format("m-%02d", i), start.plus(i, ChronoUnit.MINUTES));
            fixtures.recipient(m, child.getId(), null);
        }

        mockMvc.perform(list(childKey).param("page", "1").with(as(parent)))
                .andExpect(jsonPath("$.number").value(1))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(45))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.content[0].subject").value("m-25"))
                .andExpect(jsonPath("$.content[19].subject").value("m-06"));
        mockMvc.perform(list(childKey).param("page", "2").with(as(parent))).andExpect(jsonPath("$.content.length()").value(5));
        mockMvc.perform(list(childKey).param("size", "500").with(as(parent)))
                .andExpect(jsonPath("$.size").value(50))
                .andExpect(jsonPath("$.content.length()").value(45));
        mockMvc.perform(list(childKey).with(as(parent))).andExpect(jsonPath("$.content.length()").value(20));
    }

    // ---------------------------------------------------------------- read per player (rule 4)

    @Test
    void openingAMessageMarksItReadForThePlayerSoTheSecondParentSeesItReadAndTheFirstTimeWins() throws Exception {
        Message m = toChild("Kit", 10, null);

        mockMvc.perform(get(BASE + "/{id}", childKey, m.getId()).with(as(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(false)); // seeing it marks nothing
        mockMvc.perform(get(BASE + "/summary", secondParentKey).with(as(secondParent))).andExpect(jsonPath("$.unreadCount").value(1));

        mockMvc.perform(post(BASE + "/{id}/read", childKey, m.getId()).with(as(parent))).andExpect(status().isNoContent());
        Instant first = jdbc.queryForObject("select read_at from message_recipient where message_id = ?", Instant.class, m.getId());
        assertThat(first).isNotNull();
        mockMvc.perform(post(BASE + "/{id}/read", secondParentKey, m.getId()).with(as(secondParent))).andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("select read_at from message_recipient where message_id = ?", Instant.class, m.getId())).isEqualTo(first);
        mockMvc.perform(get(BASE + "/{id}", secondParentKey, m.getId()).with(as(secondParent))).andExpect(jsonPath("$.read").value(true));
        mockMvc.perform(get(BASE + "/summary", secondParentKey).with(as(secondParent))).andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void theListAloneMarksNothingRead() throws Exception {
        toChild("a", 10, null);
        toChild("b", 20, null);

        mockMvc.perform(list(childKey).with(as(parent))).andExpect(status().isOk());
        mockMvc.perform(list(childKey).param("scope", "history").with(as(parent))).andExpect(status().isOk());

        mockMvc.perform(get(BASE + "/summary", childKey).with(as(parent))).andExpect(jsonPath("$.unreadCount").value(2));
    }

    @Test
    void markAllReadMarksEveryUnreadMessageOfThatPlayerOnlyAndReturnsHowMany() throws Exception {
        toChild("a", 10, null);
        toChild("b", 20, null);
        toChild("c", 30, ago(5));
        toChild("deleted", 40, null);
        fixtures.softDelete(messageRepository.findAll().stream().filter(x -> x.getSubject().equals("deleted")).findFirst().orElseThrow(), manager.getId());
        toMe("mine", 10, null);

        mockMvc.perform(post(BASE + "/read-all", childKey).with(as(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marked").value(2));

        mockMvc.perform(get(BASE + "/summary", childKey).with(as(parent))).andExpect(jsonPath("$.unreadCount").value(0));
        mockMvc.perform(get(BASE + "/summary", me.key()).with(as(me.person()))).andExpect(jsonPath("$.unreadCount").value(1));
        mockMvc.perform(post(BASE + "/read-all", childKey).with(as(parent))).andExpect(jsonPath("$.marked").value(0));
    }

    // ---------------------------------------------------------------- deleted messages, labels, plain text

    @Test
    void aDeletedMessageIsGoneFromTheListTheUnreadCountTheSingleFetchAndMarkRead() throws Exception {
        Message keep = toChild("keep", 10, null);
        Message gone = toChild("gone", 20, null);
        fixtures.softDelete(gone, manager.getId());

        mockMvc.perform(list(childKey).param("scope", "history").with(as(parent)))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(keep.getId().toString()));
        mockMvc.perform(get(BASE + "/summary", childKey).with(as(parent))).andExpect(jsonPath("$.unreadCount").value(1));
        mockMvc.perform(get(BASE + "/{id}", childKey, gone.getId()).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(post(BASE + "/{id}/read", childKey, gone.getId()).with(as(parent))).andExpect(status().isNotFound());
    }

    @Test
    void theHubShowsTheClubNameForAClubMessageTheBareNameForASectionAndTeamAndDirectForAPlayerAndNeverASender() throws Exception {
        send(manager, club.getId(), sendBody("CLUB", null, null, null, "Club-wide", "B")).andExpect(status().isCreated());
        send(manager, club.getId(), sendBody("SECTION", u13.getId(), null, null, "Section", "B")).andExpect(status().isCreated());
        send(manager, club.getId(), sendBody("PLAYER", null, null, child.getId(), "Direct", "B")).andExpect(status().isCreated());

        String json = mockMvc.perform(list(childKey).param("scope", "history").with(as(parent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andReturn().getResponse().getContentAsString();
        com.fasterxml.jackson.databind.JsonNode rows = JSON.readTree(json).get("content");
        for (com.fasterxml.jackson.databind.JsonNode row : rows) {
            String expected = switch (row.get("subject").asText()) {
                case "Club-wide" -> club.getName();
                case "Section" -> "U13";
                default -> "Direct";
            };
            assertThat(row.get("audienceLabel").asText()).as(row.get("subject").asText()).isEqualTo(expected);
            assertThat(row.has("sentByName")).isFalse();
            assertThat(row.has("sentByPersonId")).isFalse();
        }
        assertThat(json).doesNotContain("Child");
    }

    @Test
    void aTeamMessageShowsTheTeamNameWithoutThePrefix() throws Exception {
        Team team = teamRepository.save(Team.builder().clubId(club.getId()).sectionId(u13.getId()).name("Villagers U13 A").active(true).build());
        Message m = fixtures.message(club.getId(), MessageAudienceType.TEAM, null, team.getId(), null, manager.getId(), "T", "B", ago(5));
        fixtures.withLabel(m, "Team: Villagers U13 A");
        fixtures.recipient(m, child.getId(), null);

        mockMvc.perform(list(childKey).with(as(parent))).andExpect(jsonPath("$.content[0].audienceLabel").value("Villagers U13 A"));
    }

    @Test
    void markupInTheTextIsReturnedLiterallyWithLineBreaksKept() throws Exception {
        send(manager, club.getId(), sendBody("PLAYER", null, null, child.getId(), "<i>Hi</i>", "Line one\n<script>x</script> https://example.com"))
                .andExpect(status().isCreated());

        mockMvc.perform(list(childKey).with(as(parent)))
                .andExpect(jsonPath("$.content[0].subject").value("<i>Hi</i>"))
                .andExpect(jsonPath("$.content[0].body").value("Line one\n<script>x</script> https://example.com"));
    }
}
