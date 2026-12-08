package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/171 Test Plan, integration tier: the level x switch matrix on {@code /api/v1/me/players/**}. For every area, a
 * contact (or the player's own login) with that one switch off is refused (403) on a direct call to that area's routes while every
 * other area still answers, and the player header ({@code GET /me/players/{key}}) is always open and reports the flags. The
 * main contact and the adult player's own record are never limited. A switch change by the main contact takes effect on the
 * next call, and Remove Access ends the link at once.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MePlayersAccessLevelMatrixIntegrationTest extends AbstractLinkIntegrationTest {

    private static final String BASE = "/api/v1/me/players/";
    private static final String PUT_BODY = "{\"isWicketKeeper\":false}";

    private static final String STATS = "STATS_RESULTS";
    private static final String SCHEDULE = "SCHEDULE";
    private static final String AVAILABILITY = "AVAILABILITY";
    private static final String UPDATES = "UPDATES";
    private static final String EDIT = "EDIT_PROFILE";

    /** One representative route per area, a few of the cheapest per area; {@code PUT} is the profile edit. */
    private static final Map<String, List<String>> ROUTES = Map.of(
            STATS, List.of("GET /results", "GET /results/summary", "GET /stats", "GET /leaderboards/awards"),
            SCHEDULE, List.of("GET /matches", "GET /fields", "GET /leagues", "GET /team-links"),
            AVAILABILITY, List.of("GET /polls", "GET /polls/closed", "GET /polls/responses"),
            UPDATES, List.of("GET /messages", "GET /messages/summary", "GET /club-info"),
            EDIT, List.of("PUT "));

    @Autowired private MockMvc mockMvc;
    @Autowired private com.cricketlegend.repository.ClubProfileRepository clubProfileRepository;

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

    private PersonLink linkOf(Person account, PersonLinkLevel level, boolean stats, boolean schedule, boolean availability,
            boolean updates, boolean edit) {
        PersonLink l = link(account, kid, club, false);
        l.setLevel(level);
        l.setCanStatsResults(stats);
        l.setCanSchedule(schedule);
        l.setCanAvailability(availability);
        l.setCanUpdates(updates);
        l.setCanEditProfile(edit);
        return personLinkRepository.save(l);
    }

    private MockHttpServletRequestBuilder call(String route, String key) {
        String[] parts = route.split(" ", 2);
        String url = BASE + key + parts[1];
        return "PUT".equals(parts[0])
                ? put(url).contentType(MediaType.APPLICATION_JSON).content(PUT_BODY)
                : get(url);
    }

    private int statusOf(String route, String key, Person who) throws Exception {
        return mockMvc.perform(call(route, key).with(as(who))).andReturn().getResponse().getStatus();
    }

    private static boolean[] allOnExcept(String area) {
        return new boolean[] {!STATS.equals(area), !SCHEDULE.equals(area), !AVAILABILITY.equals(area), !UPDATES.equals(area), !EDIT.equals(area)};
    }

    @Test
    void aContactWithOneSwitchOffIsRefusedOnThatAreaOnlyOnADirectCall() throws Exception {
        for (String area : ROUTES.keySet()) {
            Person contact = account("Cam", "Contact" + area);
            boolean[] on = allOnExcept(area);
            PersonLink l = linkOf(contact, PersonLinkLevel.CONTACT, on[0], on[1], on[2], on[3], on[4]);
            String key = l.getId().toString();

            for (Map.Entry<String, List<String>> entry : ROUTES.entrySet()) {
                for (String route : entry.getValue()) {
                    int actual = statusOf(route, key, contact);
                    if (entry.getKey().equals(area)) {
                        assertThat(actual).as("%s with %s off".formatted(route, area)).isEqualTo(403);
                    } else {
                        assertThat(actual).as("%s with only %s off".formatted(route, area)).isEqualTo(200);
                    }
                }
            }
            // the header read is always open and says what is off
            mockMvc.perform(get(BASE + key).with(as(contact))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.canViewStatsResults").value(on[0]))
                    .andExpect(jsonPath("$.canViewSchedule").value(on[1]))
                    .andExpect(jsonPath("$.canAnswerAvailability").value(on[2]))
                    .andExpect(jsonPath("$.canViewUpdates").value(on[3]))
                    .andExpect(jsonPath("$.canEditProfile").value(on[4]))
                    .andExpect(jsonPath("$.level").value("CONTACT"));
        }
    }

    @Test
    void aContactWithEverySwitchOffGets403EverywhereButTheHeaderStays200() throws Exception {
        Person contact = account("Cam", "Closed");
        PersonLink l = linkOf(contact, PersonLinkLevel.CONTACT, false, false, false, false, false);
        String key = l.getId().toString();

        for (List<String> routes : ROUTES.values()) {
            for (String route : routes) {
                assertThat(statusOf(route, key, contact)).as(route).isEqualTo(403);
            }
        }
        mockMvc.perform(get(BASE + key).with(as(contact))).andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Sam"))
                .andExpect(jsonPath("$.canViewStatsResults").value(false));
        mockMvc.perform(get("/api/v1/me/players").with(as(contact))).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void theMainContactIsNeverLimitedEvenIfItsStoredSwitchesAreOff() throws Exception {
        mainLink.setCanStatsResults(false);
        mainLink.setCanSchedule(false);
        mainLink.setCanAvailability(false);
        mainLink.setCanUpdates(false);
        mainLink.setCanEditProfile(false);
        personLinkRepository.save(mainLink);

        for (List<String> routes : ROUTES.values()) {
            for (String route : routes) {
                assertThat(statusOf(route, mainLink.getId().toString(), main)).as(route).isEqualTo(200);
            }
        }
        mockMvc.perform(get(BASE + mainLink.getId()).with(as(main)))
                .andExpect(jsonPath("$.canViewStatsResults").value(true))
                .andExpect(jsonPath("$.canEditProfile").value(true))
                .andExpect(jsonPath("$.main").value(true));
    }

    @Test
    void aJuniorsOwnLoginWithTheJuniorPresetSeesStatsScheduleAndUpdatesButNotAvailabilityOrEdit() throws Exception {
        Person login = account("Sam", "Login");
        PersonLink l = linkOf(login, PersonLinkLevel.PLAYER, true, true, false, true, false);
        String key = l.getId().toString();

        assertThat(statusOf("GET /results", key, login)).isEqualTo(200);
        assertThat(statusOf("GET /matches", key, login)).isEqualTo(200);
        assertThat(statusOf("GET /messages", key, login)).isEqualTo(200);
        assertThat(statusOf("GET /polls", key, login)).isEqualTo(403);
        assertThat(statusOf("GET /polls/closed", key, login)).isEqualTo(403);
        assertThat(statusOf("PUT ", key, login)).isEqualTo(403);
        mockMvc.perform(get(BASE + key).with(as(login))).andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("PLAYER"))
                .andExpect(jsonPath("$.canManageAgents").value(false))
                .andExpect(jsonPath("$.canEditMedical").value(false))
                .andExpect(jsonPath("$.canAnswerAvailability").value(false));
    }

    @Test
    void aJuniorsOwnLoginNeverSeesTheClubDirectoryButAContactDoes() throws Exception {
        clubProfileRepository.save(com.cricketlegend.domain.ClubProfile.builder().clubId(club.getId())
                .type(com.cricketlegend.domain.ClubProfileType.CLUB).hubInfoDirectory(true).build());
        Person login = account("Sam", "Login");
        PersonLink l = linkOf(login, PersonLinkLevel.PLAYER, true, true, true, true, true);
        Person other = account("Cam", "Contact");
        PersonLink o = linkOf(other, PersonLinkLevel.CONTACT, true, true, true, true, true);

        assertThat(statusOf("GET /club-info/contacts", l.getId().toString(), login)).isEqualTo(404);
        assertThat(statusOf("GET /club-info/contacts", o.getId().toString(), other)).isEqualTo(200);
    }

    @Test
    void aPlayerLoginCannotInviteSetSwitchesOrRemoveAnyone() throws Exception {
        Person login = account("Sam", "Login");
        PersonLink l = linkOf(login, PersonLinkLevel.PLAYER, true, true, true, true, true);
        Person other = account("Cam", "Contact");
        PersonLink o = linkOf(other, PersonLinkLevel.CONTACT, true, true, true, true, true);
        String switches = "{\"statsResults\":true,\"schedule\":true,\"availability\":false,\"updates\":true,\"editProfile\":true}";

        mockMvc.perform(put(BASE + l.getId() + "/contacts/" + o.getId() + "/switches").with(as(login))
                .contentType(MediaType.APPLICATION_JSON).content(switches)).andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + l.getId() + "/contacts/" + o.getId()).with(as(login))).andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(BASE + l.getId() + "/agents").with(as(login))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"x@example.com\",\"mode\":\"ADD\"}"))
                .andExpect(status().isForbidden());
        assertThat(personLinkRepository.findById(o.getId()).orElseThrow().isCanAvailability()).isTrue();
        assertThat(personLinkRepository.findById(o.getId()).orElseThrow().getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
    }

    @Test
    void anAdultPlayersOwnRecordIsUnchangedAndStillHasEveryArea() throws Exception {
        Person adult = account("Al", "Adult");
        PlayerProfile profile = playerProfileRepository.save(PlayerProfile.builder().personId(adult.getId()).clubId(club.getId())
                .active(true).verificationStatus(com.cricketlegend.domain.PlayerVerificationStatus.VERIFIED).build());
        adult.setDateOfBirth(java.time.LocalDate.of(1990, 1, 1));
        personRepository.save(adult);
        String key = "self:" + profile.getId();

        for (List<String> routes : ROUTES.values()) {
            for (String route : routes) {
                assertThat(statusOf(route, key, adult)).as(route).isEqualTo(200);
            }
        }
        mockMvc.perform(get(BASE + key).with(as(adult))).andExpect(jsonPath("$.self").value(true))
                .andExpect(jsonPath("$.level").doesNotExist())
                .andExpect(jsonPath("$.canViewSchedule").value(true))
                .andExpect(jsonPath("$.canManageAgents").value(true));
    }

    @Test
    void theMainContactSwitchesAnAreaOnAndTheContactGetsItOnTheNextCallThenRemoveAccessEndsTheLink() throws Exception {
        Person contact = account("Cam", "Contact");
        PersonLink l = linkOf(contact, PersonLinkLevel.CONTACT, true, true, false, true, true);
        String key = l.getId().toString();
        assertThat(statusOf("GET /polls", key, contact)).isEqualTo(403);

        mockMvc.perform(put(BASE + mainLink.getId() + "/contacts/" + l.getId() + "/switches").with(as(main))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"statsResults\":true,\"schedule\":true,\"availability\":true,\"updates\":true,\"editProfile\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availability").value(true));
        assertThat(statusOf("GET /polls", key, contact)).isEqualTo(200);

        mockMvc.perform(delete(BASE + mainLink.getId() + "/contacts/" + l.getId()).with(as(main))).andExpect(status().isNoContent());

        PersonLink ended = personLinkRepository.findById(l.getId()).orElseThrow();
        assertThat(ended.getStatus()).isEqualTo(PersonLinkStatus.REVOKED);
        assertThat(ended.getRevokedAt()).isNotNull();
        assertThat(ended.getRevokedByPersonId()).isEqualTo(main.getId());
        // the removed contact is gone at once: the same 404 as a link that never existed
        assertThat(statusOf("GET /polls", key, contact)).isEqualTo(404);
        mockMvc.perform(get(BASE + key).with(as(contact))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/players").with(as(contact))).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void switchesAndRemoveEndpointsRefuseASecondContactAndUnknownLinksAndTheMainContact() throws Exception {
        Person contact = account("Cam", "Contact");
        PersonLink l = linkOf(contact, PersonLinkLevel.CONTACT, true, true, true, true, true);
        String all = "{\"statsResults\":true,\"schedule\":true,\"availability\":true,\"updates\":true,\"editProfile\":true}";

        // a second contact: 403
        mockMvc.perform(put(BASE + l.getId() + "/contacts/" + mainLink.getId() + "/switches").with(as(contact))
                .contentType(MediaType.APPLICATION_JSON).content(all)).andExpect(status().isForbidden());
        mockMvc.perform(delete(BASE + l.getId() + "/contacts/" + mainLink.getId()).with(as(contact))).andExpect(status().isForbidden());
        // unknown link: 404
        mockMvc.perform(put(BASE + mainLink.getId() + "/contacts/" + UUID.randomUUID() + "/switches").with(as(main))
                .contentType(MediaType.APPLICATION_JSON).content(all)).andExpect(status().isNotFound());
        mockMvc.perform(delete(BASE + mainLink.getId() + "/contacts/" + UUID.randomUUID()).with(as(main))).andExpect(status().isNotFound());
        // the main contact and the caller's own link: 409
        mockMvc.perform(put(BASE + mainLink.getId() + "/contacts/" + mainLink.getId() + "/switches").with(as(main))
                .contentType(MediaType.APPLICATION_JSON).content(all)).andExpect(status().isConflict());
        mockMvc.perform(delete(BASE + mainLink.getId() + "/contacts/" + mainLink.getId()).with(as(main))).andExpect(status().isConflict());
        // an unheld player key: 404, never 403
        mockMvc.perform(delete(BASE + UUID.randomUUID() + "/contacts/" + l.getId()).with(as(main))).andExpect(status().isNotFound());
        assertThat(personLinkRepository.findById(mainLink.getId()).orElseThrow().getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
    }
}
