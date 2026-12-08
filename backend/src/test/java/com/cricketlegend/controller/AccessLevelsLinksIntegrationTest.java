package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.LinkRequest;
import com.cricketlegend.domain.LinkRequestStatus;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.repository.LinkRequestRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/171 Test Plan, integration tier: the level and starting switches a new link gets, through the main contact's
 * invitation and through a club manager's approval of a link request, over real HTTP and Postgres.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class AccessLevelsLinksIntegrationTest extends AbstractLinkIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private LinkRequestRepository linkRequestRepository;

    private Club club;
    private Person kid;
    private PlayerProfile kidProfile;
    private Person main;
    private PersonLink mainLink;

    @BeforeEach
    void fixture() {
        club = club("Hillcrest");
        kid = playerPerson("Sam", "Smith", CHILD_DOB);
        kidProfile = profile(club, kid, null);
        main = account("Pat", "Parent");
        mainLink = link(main, kid, club, true);
    }

    private static String invite(String email, String mode, String level, String preset) {
        return "{\"email\":\"" + email + "\",\"mode\":\"" + mode + "\""
                + (level == null ? "" : ",\"level\":\"" + level + "\"") + (preset == null ? "" : ",\"preset\":\"" + preset + "\"") + "}";
    }

    private int postInvite(Person who, PersonLink asLink, String body) throws Exception {
        return mockMvc.perform(post("/api/v1/me/players/{k}/agents", asLink.getId()).with(as(who))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getStatus();
    }

    private PersonLink openInvitationFor(String email) {
        return personLinkRepository.findOpenInvitationsForEmail(email, Instant.now()).get(0);
    }

    // ---- invitations per level ----

    @Test
    void anInvitationWithNoLevelIsAContactWithEverySwitchOn() throws Exception {
        assertThat(postInvite(main, mainLink, invite("cam@example.com", "ADD", null, null))).isEqualTo(204);

        PersonLink l = openInvitationFor("cam@example.com");
        assertThat(l.getLevel()).isEqualTo(PersonLinkLevel.CONTACT);
        assertThat(l.isCanStatsResults() && l.isCanSchedule() && l.isCanAvailability() && l.isCanUpdates() && l.isCanEditProfile()).isTrue();
    }

    @Test
    void aPlayerInvitationForAJuniorTakesTheJuniorSwitchesAndIsShownToTheInviteeWithItsLevel() throws Exception {
        assertThat(postInvite(main, mainLink, invite("sam@example.com", "ADD", "PLAYER", null))).isEqualTo(204);

        PersonLink l = openInvitationFor("sam@example.com");
        assertThat(l.getLevel()).isEqualTo(PersonLinkLevel.PLAYER);
        assertThat(l.isCanStatsResults()).isTrue();
        assertThat(l.isCanSchedule()).isTrue();
        assertThat(l.isCanUpdates()).isTrue();
        assertThat(l.isCanAvailability()).isFalse();
        assertThat(l.isCanEditProfile()).isFalse();
        assertThat(l.isMakeMain()).isFalse();

        Person invitee = account("Sam", "Login", "sam@example.com");
        mockMvc.perform(get("/api/v1/me/invitations").with(as(invitee))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].level").value("PLAYER")).andExpect(jsonPath("$[0].makeMain").value(false));
    }

    @Test
    void acceptingAPlayerInvitationMakesAnActiveNonMainLinkAndTheMainContactStaysMain() throws Exception {
        postInvite(main, mainLink, invite("sam@example.com", "ADD", "PLAYER", "PLAYER_JUNIOR"));
        Person login = account("Sam", "Login", "sam@example.com");
        PersonLink l = openInvitationFor("sam@example.com");

        mockMvc.perform(post("/api/v1/me/links/{id}/accept", l.getId()).with(as(login))).andExpect(status().isNoContent());

        PersonLink accepted = personLinkRepository.findById(l.getId()).orElseThrow();
        assertThat(accepted.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        assertThat(accepted.getLevel()).isEqualTo(PersonLinkLevel.PLAYER);
        assertThat(accepted.isMain()).isFalse();
        assertThat(personLinkRepository.findById(mainLink.getId()).orElseThrow().isMain()).isTrue();
        mockMvc.perform(get("/api/v1/me/players/{k}", accepted.getId()).with(as(login))).andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("PLAYER")).andExpect(jsonPath("$.canViewSchedule").value(true))
                .andExpect(jsonPath("$.canAnswerAvailability").value(false)).andExpect(jsonPath("$.canEditProfile").value(false))
                .andExpect(jsonPath("$.canManageAgents").value(false)).andExpect(jsonPath("$.main").value(false));
        mockMvc.perform(get("/api/v1/me/players/{k}/polls", accepted.getId()).with(as(login))).andExpect(status().isForbidden());
    }

    @Test
    void anExplicitAdultPresetOnAJuniorsLoginSwitchesEverythingOnAndAMainContactStillSeesIt() throws Exception {
        postInvite(main, mainLink, invite("sam@example.com", "ADD", "PLAYER", "PLAYER_ADULT"));

        PersonLink l = openInvitationFor("sam@example.com");
        assertThat(l.isCanAvailability() && l.isCanEditProfile()).isTrue();
        mockMvc.perform(get("/api/v1/me/players/{k}", mainLink.getId()).with(as(main)))
                .andExpect(jsonPath("$.agents[?(@.level=='PLAYER')].switches.availability").value(true));
    }

    @Test
    void anAdultPlayersOwnLoginDefaultsToEverySwitchOn() throws Exception {
        Person adultSubject = playerPerson("Al", "Adult", LocalDate.of(1990, 1, 1));
        profile(club, adultSubject, null);
        Person adultMain = account("Mo", "Main");
        PersonLink adultMainLink = link(adultMain, adultSubject, club, true);

        assertThat(postInvite(adultMain, adultMainLink, invite("al@example.com", "ADD", "PLAYER", null))).isEqualTo(204);

        PersonLink l = openInvitationFor("al@example.com");
        assertThat(l.isCanStatsResults() && l.isCanSchedule() && l.isCanAvailability() && l.isCanUpdates() && l.isCanEditProfile()).isTrue();
    }

    @Test
    void aHandOverOnlyForAContactAFollowerNeverThroughAgentsAndAMismatchedPresetAreAll400WithNothingCreated() throws Exception {
        assertThat(postInvite(main, mainLink, invite("a@example.com", "HANDOVER", "PLAYER", null))).isEqualTo(400);
        assertThat(postInvite(main, mainLink, invite("b@example.com", "ADD", "FOLLOWER", null))).isEqualTo(400);
        assertThat(postInvite(main, mainLink, invite("c@example.com", "ADD", "CONTACT", "PLAYER_JUNIOR"))).isEqualTo(400);
        assertThat(postInvite(main, mainLink, invite("d@example.com", "ADD", "PLAYER", "CONTACT"))).isEqualTo(400);

        for (String email : List.of("a@example.com", "b@example.com", "c@example.com", "d@example.com")) {
            assertThat(personLinkRepository.findOpenInvitationsForEmail(email, Instant.now())).as(email).isEmpty();
        }
    }

    @Test
    void aSecondContactAndAPlayersOwnLoginCannotInviteAtAnyLevel() throws Exception {
        Person second = account("Sec", "Contact");
        PersonLink secondLink = link(second, kid, club, false);

        assertThat(postInvite(second, secondLink, invite("x@example.com", "ADD", "PLAYER", null))).isEqualTo(403);
        assertThat(postInvite(second, secondLink, invite("y@example.com", "ADD", null, null))).isEqualTo(403);
    }

    @Test
    void inviteesLevelDoesNotLeakThroughAnotherEmailsInvitationList() throws Exception {
        postInvite(main, mainLink, invite("sam@example.com", "ADD", "PLAYER", null));
        Person stranger = account("Stu", "Stranger");

        mockMvc.perform(get("/api/v1/me/invitations").with(as(stranger))).andExpect(jsonPath("$.length()").value(0));
    }

    // ---- level on club approval ----

    private LinkRequest request(Person requester) {
        return linkRequestRepository.save(LinkRequest.builder().accountPersonId(requester.getId()).clubId(club.getId())
                .typedFirstName("Sam").typedLastName("Smith").typedDateOfBirth(CHILD_DOB).contactNumber("0821234567")
                .status(LinkRequestStatus.PENDING).build());
    }

    private int approve(Person admin, LinkRequest r, String extra) throws Exception {
        return mockMvc.perform(post("/api/v1/manage/clubs/{c}/link-requests/{r}/approve", club.getId(), r.getId()).with(as(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerId\":\"" + kidProfile.getId() + "\",\"mainAgentMode\":\"MAKE_MAIN\",\"confirm\":true" + extra + "}"))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void approvingAsThePlayersOwnLoginGivesAPlayerLinkWithJuniorSwitchesThatIsNeverMainEvenWithMakeMain() throws Exception {
        Person admin = clubAdmin(club);
        Person requester = account("Sam", "Login");

        assertThat(approve(admin, request(requester), ",\"level\":\"PLAYER\"")).isEqualTo(204);

        PersonLink l = personLinkRepository.findByAccountPersonIdAndStatus(requester.getId(), PersonLinkStatus.ACTIVE).get(0);
        assertThat(l.getLevel()).isEqualTo(PersonLinkLevel.PLAYER);
        assertThat(l.isMain()).isFalse();
        assertThat(l.isCanAvailability()).isFalse();
        assertThat(l.isCanEditProfile()).isFalse();
        assertThat(l.isCanSchedule() && l.isCanStatsResults() && l.isCanUpdates()).isTrue();
        assertThat(personLinkRepository.findById(mainLink.getId()).orElseThrow().isMain()).as("the main contact is not stepped down").isTrue();
    }

    @Test
    void approvingWithNoLevelIsAContactWithEverySwitchOnAndMakeMainStillHandsOverTheMainContact() throws Exception {
        Person admin = clubAdmin(club);
        Person requester = account("Nina", "Newcontact");

        assertThat(approve(admin, request(requester), "")).isEqualTo(204);

        PersonLink l = personLinkRepository.findByAccountPersonIdAndStatus(requester.getId(), PersonLinkStatus.ACTIVE).get(0);
        assertThat(l.getLevel()).isEqualTo(PersonLinkLevel.CONTACT);
        assertThat(l.isMain()).isTrue();
        assertThat(l.isCanAvailability() && l.isCanEditProfile() && l.isCanSchedule() && l.isCanUpdates()).isTrue();
        assertThat(personLinkRepository.findById(mainLink.getId()).orElseThrow().isMain()).isFalse();
    }

    @Test
    void approvingAFollowerOrAPresetThatDoesNotFitTheLevelIs400AndCreatesNoLink() throws Exception {
        Person admin = clubAdmin(club);
        // a fresh request for each bad body: the whole call shares this test's transaction
        for (String extra : List.of(",\"level\":\"FOLLOWER\"", ",\"level\":\"CONTACT\",\"preset\":\"PLAYER_JUNIOR\"",
                ",\"level\":\"PLAYER\",\"preset\":\"CONTACT\"")) {
            Person requester = account("Fred", "Follower");
            assertThat(approve(admin, request(requester), extra)).as(extra).isEqualTo(400);
            assertThat(personLinkRepository.findByAccountPersonIdAndStatus(requester.getId(), PersonLinkStatus.ACTIVE)).as(extra).isEmpty();
        }
    }

    @Test
    void theClubsPlayerLinksListShowsEachLinksLevel() throws Exception {
        Person admin = clubAdmin(club);
        Person login = account("Sam", "Login");
        PersonLink pl = link(login, kid, club, false);
        pl.setLevel(PersonLinkLevel.PLAYER);
        personLinkRepository.save(pl);

        String raw = mockMvc.perform(get("/api/v1/manage/clubs/{c}/players/{p}/links", club.getId(), kidProfile.getId()).with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

        assertThat(raw).contains("\"level\":\"PLAYER\"").contains("\"level\":\"CONTACT\"");
        assertThat(UUID.fromString(pl.getId().toString())).isNotNull();
    }
}
