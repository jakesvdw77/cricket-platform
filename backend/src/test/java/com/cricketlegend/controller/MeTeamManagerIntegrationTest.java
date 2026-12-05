package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSideBowlingPlan;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.dto.MyMatchSideDto;
import com.cricketlegend.repository.MatchSideBowlingPlanRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/164 Test Plan, the person side {@code /api/v1/me/team-manager/**} through real HTTP and real Postgres: an
 * on-the-day person reads their match (200), another match of the same team (404), the squad (403), after the window
 * (403 TEAM_MANAGER_ACCESS_ENDED) and an unrelated person (404); a standing manager reads the squad; the payload carries
 * exactly the documented keys and no email, date of birth, medical or photo field; and the match links (rule 20) can be
 * set, cleared, refused and never touch any other field.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MeTeamManagerIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String LIST = "/api/v1/me/team-manager/matches";
    private static final String ONE = "/api/v1/me/team-manager/matches/{m}";
    private static final String LINKS = "/api/v1/me/team-manager/matches/{m}/links";
    private static final String SQUAD = "/api/v1/me/team-manager/teams/{t}/squad";

    @Autowired private MatchSideBowlingPlanRepository planRepository;

    private World w;
    private Person stand; // the on-the-day manager
    private Person standing; // the standing manager
    private PlayerProfile ann; // adult, shirt 7
    private PlayerProfile bob; // adult, no number
    private PlayerProfile kid; // junior
    private PlayerProfile cal; // adult, 12th man
    private Match m;
    private MatchSide side;

    @BeforeEach
    void fixture() {
        w = world();
        stand = account("Sam", "Stand");
        standing = account("Sol", "Season");
        ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        bob = adult(w, "Bob", "Beta", null, null);
        kid = junior(w, "Kim", "Kid", "0832222222", "Karen Kid", "0843333333");
        cal = adult(w, "Cal", "Gamma", "0854444444", 12);
        squad(w, w.team(), ann, bob, kid, cal);
        m = match(w, hoursFromNow(48));
        // batting order: Kim, Ann, Bob; Cal is the 12th man
        side = side(m, w.team(), true, true, kid, ann, bob);
        side.setCaptainPlayerId(ann.getId());
        side.setWicketKeeperPlayerId(kid.getId());
        side.setTwelfthManPlayerId(cal.getId());
        sideRepository.save(side);
    }

    private String body(Person who, String url, Object... args) throws Exception {
        return mockMvc.perform(get(url, args).with(as(who))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    // ------------------------------------------------------------------ payload shape and privacy

    @Test
    void theMatchPayloadHasExactlyTheDocumentedKeysIncludingTheTwoLinks() throws Exception {
        assignMatch(w, stand, m);

        JsonNode node = json(body(stand, ONE, m.getId()));

        assertThat(keys(node)).containsExactlyInAnyOrder(
                "matchId", "teamId", "date", "time", "phase", "status", "venue", "playingAreaId", "playingAreaName",
                "playingAreaLatitude", "playingAreaLongitude", "playingAreaAccessLatitude", "playingAreaAccessLongitude",
                "playingAreaAccessNote", "ourTeam", "opposition", "ourSideHome", "league", "season", "kind", "accessEndsAt",
                "announced", "sideSaved", "captain", "keeper", "lineup", "notes", "playingConditions", "bowlingPlan",
                "scoringUrl", "streamingUrl");
        assertThat(keys(node.get("lineup").get(0))).containsExactlyInAnyOrder(
                "firstName", "lastName", "shirtNumber", "battingPosition", "captain", "keeper", "twelfth", "role", "contacts");
        assertThat(keys(node.get("lineup").get(0).get("contacts").get(0))).containsExactlyInAnyOrder("label", "phone");
    }

    @Test
    void noEmailDateOfBirthMedicalPhotoOrIdOfAPlayerIsEverInAResponseOfTheNewEndpoints() throws Exception {
        assignMatch(w, stand, m);
        assignSeason(w, standing);
        Set<String> forbiddenKeys = Set.of("email", "dateOfBirth", "dob", "birthDate", "address", "medicalAidProvider",
                "medicalAidMemberNumber", "photoUrl", "personId", "playerProfileId", "playerId", "clubMembershipNumber");

        for (JsonNode node : List.of(
                json(body(stand, ONE, m.getId())),
                json(body(stand, LIST)),
                json(body(standing, SQUAD, w.team().getId())))) {
            assertThat(allFieldNames(node)).doesNotContainAnyElementsOf(forbiddenKeys);
            for (String text : allTextValues(node)) {
                assertThat(text).doesNotContain("@private.test").doesNotContain("MED-SECRET").doesNotContain("img.example.com");
            }
        }
        assertThat(allTextValues(json(body(stand, ONE, m.getId())))).doesNotContain(ann.getPersonId().toString(), kid.getPersonId().toString());
    }

    @Test
    void responsesAreNeverCachedBecauseTheyCarryContactNumbers() throws Exception {
        assignMatch(w, stand, m);

        mockMvc.perform(get(ONE, m.getId()).with(as(stand))).andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header().string("Cache-Control",
                        org.hamcrest.Matchers.containsString("no-store")));
    }

    // ------------------------------------------------------------------ contacts (rule 8) and the line-up (rule 7)

    @Test
    void aJuniorGetsTheParentOrGuardianNumbersAndAnAdultTheirOwnAndNoNumberMeansNoContact() throws Exception {
        assignMatch(w, stand, m);

        JsonNode lineup = json(body(stand, ONE, m.getId())).get("lineup");

        JsonNode junior = lineup.get(0);
        assertThat(junior.get("firstName").asText()).isEqualTo("Kim");
        assertThat(junior.get("contacts")).hasSize(2);
        assertThat(junior.get("contacts").get(0).get("label").asText()).isEqualTo("Parent or guardian");
        assertThat(junior.get("contacts").get(0).get("phone").asText()).isEqualTo("0832222222");
        assertThat(junior.get("contacts").get(1).get("label").asText()).isEqualTo("Karen Kid");
        assertThat(junior.get("contacts").get(1).get("phone").asText()).isEqualTo("0843333333");
        JsonNode adultRow = lineup.get(1);
        assertThat(adultRow.get("contacts")).hasSize(1);
        assertThat(adultRow.get("contacts").get(0).get("phone").asText()).isEqualTo("0821111111");
        assertThat(lineup.get(2).get("firstName").asText()).isEqualTo("Bob");
        assertThat(lineup.get(2).get("contacts")).isEmpty(); // "No number on file" is the client's wording for an empty list
    }

    @Test
    void theLineupIsInBattingOrderWithTheTwelfthManLastEvenWhenTheOrderIsHiddenFromParents() throws Exception {
        side.setShowBattingOrder(false);
        sideRepository.save(side);
        assignMatch(w, stand, m);

        JsonNode node = json(body(stand, ONE, m.getId()));

        List<String> names = new java.util.ArrayList<>();
        node.get("lineup").forEach(p -> names.add(p.get("firstName").asText()));
        assertThat(names).containsExactly("Kim", "Ann", "Bob", "Cal");
        assertThat(node.get("lineup").get(0).get("battingPosition").asInt()).isEqualTo(1);
        assertThat(node.get("lineup").get(2).get("battingPosition").asInt()).isEqualTo(3);
        JsonNode twelfth = node.get("lineup").get(3);
        assertThat(twelfth.get("twelfth").asBoolean()).isTrue();
        assertThat(twelfth.get("battingPosition").isNull()).isTrue();
        assertThat(node.get("announced").asBoolean()).isTrue();
    }

    @Test
    void anUnannouncedSideIsStillShownAndSaysSoAndNoSavedSideShowsNothing() throws Exception {
        side.setAnnounced(false);
        sideRepository.save(side);
        Match bare = match(w, hoursFromNow(72));
        assignMatch(w, stand, m);
        assignMatch(w, stand, bare);

        JsonNode withSide = json(body(stand, ONE, m.getId()));
        JsonNode noSide = json(body(stand, ONE, bare.getId()));

        assertThat(withSide.get("announced").asBoolean()).isFalse();
        assertThat(withSide.get("sideSaved").asBoolean()).isTrue();
        assertThat(withSide.get("lineup")).hasSize(4);
        assertThat(noSide.get("sideSaved").asBoolean()).isFalse();
        assertThat(noSide.get("lineup")).isEmpty();
        assertThat(noSide.get("captain").isNull()).isTrue();
        assertThat(noSide.get("keeper").isNull()).isTrue();
    }

    @Test
    void theCaptainAndKeeperAreNamedWithTheirContactsAndOtherPlayersAreNotMarked() throws Exception {
        assignMatch(w, stand, m);

        JsonNode node = json(body(stand, ONE, m.getId()));

        assertThat(node.get("captain").get("firstName").asText()).isEqualTo("Ann");
        assertThat(node.get("captain").get("contacts").get(0).get("phone").asText()).isEqualTo("0821111111");
        assertThat(node.get("keeper").get("firstName").asText()).isEqualTo("Kim");
        assertThat(node.get("keeper").get("contacts").get(0).get("label").asText()).isEqualTo("Parent or guardian");
        assertThat(node.get("lineup").get(1).get("captain").asBoolean()).isTrue();
        assertThat(node.get("lineup").get(0).get("keeper").asBoolean()).isTrue();
        assertThat(node.get("lineup").get(2).get("captain").asBoolean()).isFalse();
    }

    @Test
    void theOppositionAndOtherTeamsPlayersNeverAppear() throws Exception {
        PlayerProfile other = adult(w, "Zed", "Otherteam", "0869999999", 99);
        squad(w, w.opposition(), other);
        assignMatch(w, stand, m);

        JsonNode node = json(body(stand, ONE, m.getId()));

        assertThat(allTextValues(node)).doesNotContain("Zed", "Otherteam", "0869999999");
        assertThat(node.get("opposition").get("name").asText()).isEqualTo("Occasionals");
        assertThat(node.get("ourTeam").get("name").asText()).isEqualTo("1st XI");
    }

    @Test
    void theBowlingPlanIsInOrderWithNamesAndOversForTheTeamManagerAndNeverInAParentsHubRead() throws Exception {
        planRepository.save(MatchSideBowlingPlan.builder().matchSideId(side.getId()).position(1).playerId(ann.getId())
                .plannedOvers(4).note("Opens, pace").build());
        planRepository.save(MatchSideBowlingPlan.builder().matchSideId(side.getId()).position(2).playerId(bob.getId()).build());
        assignMatch(w, stand, m);

        JsonNode plan = json(body(stand, ONE, m.getId())).get("bowlingPlan");

        assertThat(plan).hasSize(2);
        assertThat(plan.get(0).get("position").asInt()).isEqualTo(1);
        assertThat(plan.get(0).get("firstName").asText()).isEqualTo("Ann");
        assertThat(plan.get(0).get("plannedOvers").asInt()).isEqualTo(4);
        assertThat(plan.get(0).get("note").asText()).isEqualTo("Opens, pace");
        assertThat(plan.get(1).get("firstName").asText()).isEqualTo("Bob");
        assertThat(plan.get(1).get("plannedOvers").isNull()).isTrue();

        // A parent holding a player of the team reads the Hub match: no plan, no bowling key at all.
        Person parent = account("Pat", "Parent");
        com.cricketlegend.domain.PersonLink link = link(parent, personRepository.findById(kid.getPersonId()).orElseThrow(), w.club(), true);
        String hub = mockMvc.perform(get("/api/v1/me/players/{k}/matches/{m}", link.getId(), m.getId()).with(as(parent)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(allFieldNames(json(hub))).noneMatch(name -> name.toLowerCase().contains("bowling") || name.toLowerCase().contains("plan"));
        assertThat(MyMatchSideDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("name", "logoUrl", "mine", "announced", "showBattingOrder", "players");
    }

    @Test
    void theNotesOfTheAssignmentAreShownToTheAssignedPersonOnly() throws Exception {
        TeamManagerAssignment a = assignMatch(w, stand, m);
        a.setNotes("Meet at 8\nToss at 9");
        assignmentRepository.save(a);
        Person other = account("Olly", "Other");
        assignMatch(w, other, m);

        assertThat(json(body(stand, ONE, m.getId())).get("notes")).extracting(JsonNode::asText).containsExactly("Meet at 8", "Toss at 9");
        assertThat(json(body(other, ONE, m.getId())).get("notes")).isEmpty();
    }

    // ------------------------------------------------------------------ who can read what

    @Test
    void anOnTheDayPersonReadsTheirMatchButNotAnotherMatchOfTheSameTeamNorTheSquad() throws Exception {
        Match another = match(w, hoursFromNow(96));
        assignMatch(w, stand, m);

        mockMvc.perform(get(ONE, m.getId()).with(as(stand))).andExpect(status().isOk())
                .andExpect(jsonPath("$.kind").value("MATCH"))
                .andExpect(jsonPath("$.accessEndsAt").isNotEmpty());
        mockMvc.perform(get(ONE, another.getId()).with(as(stand))).andExpect(status().isNotFound());
        mockMvc.perform(get(SQUAD, w.team().getId()).with(as(stand))).andExpect(status().isForbidden());
        mockMvc.perform(get(ONE, UUID.randomUUID()).with(as(stand))).andExpect(status().isNotFound());
    }

    @Test
    void anUnrelatedPersonAndALoginWithNoAssignmentGet404AndNoLoginGets401() throws Exception {
        assignMatch(w, stand, m);
        Person stranger = account("Sue", "Stranger");

        mockMvc.perform(get(ONE, m.getId()).with(as(stranger))).andExpect(status().isNotFound());
        mockMvc.perform(get(SQUAD, w.team().getId()).with(as(stranger))).andExpect(status().isNotFound());
        mockMvc.perform(get(LIST).with(as(stranger))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get(ONE, m.getId())).andExpect(status().isUnauthorized());
        mockMvc.perform(get(LIST)).andExpect(status().isUnauthorized());
        mockMvc.perform(put(LINKS, m.getId()).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
    }

    @Test
    void anAssignmentToAMatchOfTheOtherClubIsNotReadableAsAnotherClubsMatchEither() throws Exception {
        World elsewhere = world();
        Match foreign = match(elsewhere, hoursFromNow(48));
        assignMatch(w, stand, m);

        mockMvc.perform(get(ONE, foreign.getId()).with(as(stand))).andExpect(status().isNotFound());
    }

    @Test
    void afterTheWindowEveryReadOfTheMatchIs403WithTheStableCodeAndTheMatchLeavesTheList() throws Exception {
        Match old = match(w, hoursFromNow(-25)); // default window is 24 hours after the start
        side(old, w.team(), true, true, ann);
        assignMatch(w, stand, old);

        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("TEAM_MANAGER_ACCESS_ENDED"));
        mockMvc.perform(get(LIST).with(as(stand))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void changingTheClubHoursChangesTheResultOnTheNextRequest() throws Exception {
        Match old = match(w, hoursFromNow(-30));
        assignMatch(w, stand, old);

        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isForbidden());
        clubHours(w, 48);
        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isOk());
        clubHours(w, 1);
        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isForbidden());
    }

    @Test
    void reschedulingTheMatchMovesTheWindow() throws Exception {
        Match old = match(w, hoursFromNow(-30));
        assignMatch(w, stand, old);
        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isForbidden());

        old.setMatchDate(hoursFromNow(5));
        matchRepository.save(old);

        mockMvc.perform(get(ONE, old.getId()).with(as(stand))).andExpect(status().isOk());
    }

    @Test
    void aCancelledMatchEndsAccessAtOnce() throws Exception {
        assignMatch(w, stand, m);
        mockMvc.perform(get(ONE, m.getId()).with(as(stand))).andExpect(status().isOk());

        m.setActive(false);
        matchRepository.save(m);

        mockMvc.perform(get(ONE, m.getId()).with(as(stand))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("TEAM_MANAGER_ACCESS_ENDED"));
        mockMvc.perform(get(LIST).with(as(stand))).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void aSuspendedPersonIs403OnEveryRoute() throws Exception {
        assignMatch(w, stand, m);
        stand.setStatus(PersonStatus.SUSPENDED);
        personRepository.save(stand);

        mockMvc.perform(get(LIST).with(as(stand))).andExpect(status().isForbidden());
        mockMvc.perform(get(ONE, m.getId()).with(as(stand))).andExpect(status().isForbidden());
        mockMvc.perform(put(LINKS, m.getId()).with(as(stand)).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }

    // ------------------------------------------------------------------ the list

    @Test
    void theListIsSoonestFirstWithKindAndEndOfAccessAndCarriesNoPlayers() throws Exception {
        Match later = match(w, hoursFromNow(120));
        Match sooner = match(w, hoursFromNow(10));
        assignMatch(w, stand, later);
        assignMatch(w, stand, sooner);
        assignMatch(w, stand, m);

        JsonNode rows = json(body(stand, LIST));

        assertThat(rows).hasSize(3);
        assertThat(rows.get(0).get("matchId").asText()).isEqualTo(sooner.getId().toString());
        assertThat(rows.get(1).get("matchId").asText()).isEqualTo(m.getId().toString());
        assertThat(rows.get(2).get("matchId").asText()).isEqualTo(later.getId().toString());
        assertThat(keys(rows.get(0))).containsExactlyInAnyOrder("matchId", "teamId", "date", "time", "phase", "home", "away",
                "leagueName", "venue", "kind", "accessEndsAt", "announced");
        assertThat(rows.get(0).get("kind").asText()).isEqualTo("MATCH");
        assertThat(rows.get(0).get("accessEndsAt").asText()).isNotBlank();
        assertThat(allFieldNames(rows)).doesNotContain("lineup", "contacts", "notes", "bowlingPlan");
    }

    @Test
    void aStandingManagerSeesEveryMatchOfTheTeamInTheSeasonAndNothingOfOtherTeamsOrSeasons() throws Exception {
        Match one = match(w, hoursFromNow(24));
        Match two = match(w, hoursFromNow(200));
        Match derbyOther = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.opposition().getId())
                .awayTeamName("Occasionals").seasonId(w.season().getId()).matchDate(hoursFromNow(24)).venue("Elsewhere").active(true).build());
        Season old = seasonRepository.save(Season.builder().clubId(w.club().getId()).label(unique("old"))
                .startDate(java.time.LocalDate.now().minusDays(400)).endDate(java.time.LocalDate.now().minusDays(100)).active(true).build());
        Match lastSeason = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamName("Occasionals").seasonId(old.getId()).matchDate(hoursFromNow(24)).venue("Old").active(true).build());
        assignSeason(w, standing);

        JsonNode rows = json(body(standing, LIST));

        List<String> ids = new java.util.ArrayList<>();
        rows.forEach(r -> ids.add(r.get("matchId").asText()));
        assertThat(ids).contains(m.getId().toString(), one.getId().toString(), two.getId().toString())
                .doesNotContain(derbyOther.getId().toString(), lastSeason.getId().toString());
        rows.forEach(r -> assertThat(r.get("kind").asText()).isEqualTo("SEASON"));
        mockMvc.perform(get(ONE, one.getId()).with(as(standing))).andExpect(status().isOk()).andExpect(jsonPath("$.kind").value("SEASON"));
        mockMvc.perform(get(ONE, derbyOther.getId()).with(as(standing))).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ the squad (rule 6)

    @Test
    void aStandingManagerReadsTheWholeSquadWithContactsAndTheSeasonNotes() throws Exception {
        TeamManagerAssignment a = assignSeason(w, standing);
        a.setNotes("Season note one");
        assignmentRepository.save(a);

        JsonNode node = json(body(standing, SQUAD, w.team().getId()));

        assertThat(keys(node)).containsExactlyInAnyOrder("teamId", "team", "season", "kind", "players", "notes", "playingConditions");
        List<String> names = new java.util.ArrayList<>();
        node.get("players").forEach(p -> names.add(p.get("lastName").asText()));
        assertThat(names).containsExactly("Alpha", "Beta", "Gamma", "Kid"); // squad by surname, including the 12th man
        assertThat(node.get("players").get(0).get("contacts").get(0).get("phone").asText()).isEqualTo("0821111111");
        assertThat(node.get("players").get(3).get("contacts").get(0).get("label").asText()).isEqualTo("Parent or guardian");
        assertThat(node.get("notes")).extracting(JsonNode::asText).containsExactly("Season note one");
    }

    @Test
    void theSquadOfAnotherTeamOrWithoutAStandingAssignmentIsRefused() throws Exception {
        assignSeason(w, standing);
        assignMatch(w, stand, m);

        mockMvc.perform(get(SQUAD, w.opposition().getId()).with(as(standing))).andExpect(status().isNotFound());
        mockMvc.perform(get(SQUAD, w.team().getId()).with(as(stand))).andExpect(status().isForbidden());
    }

    @Test
    void aStandingAssignmentWhoseSeasonHasEndedIs403OnTheSquadAndAMatchRead() throws Exception {
        Season over = seasonRepository.save(Season.builder().clubId(w.club().getId()).label(unique("over"))
                .startDate(java.time.LocalDate.now().minusDays(100)).endDate(java.time.LocalDate.now().minusDays(2)).active(true).build());
        assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(standing.getId())
                .teamId(w.team().getId()).kind(com.cricketlegend.domain.TeamManagerKind.SEASON).seasonId(over.getId()).build());
        Match inOver = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamName("Occasionals").seasonId(over.getId()).matchDate(hoursFromNow(-100)).venue("V").active(true).build());

        mockMvc.perform(get(SQUAD, w.team().getId()).with(as(standing))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("TEAM_MANAGER_ACCESS_ENDED"));
        mockMvc.perform(get(ONE, inOver.getId()).with(as(standing))).andExpect(status().isForbidden());
    }

    // ------------------------------------------------------------------ a parent with a held player gets nothing new

    @Test
    void aParentWithAHeldPlayerAndNoAssignmentGetsNoTeamManagerDataAndTheAccessSaysInactive() throws Exception {
        Person parent = account("Pat", "Parent");
        link(parent, personRepository.findById(kid.getPersonId()).orElseThrow(), w.club(), true);

        mockMvc.perform(get(LIST).with(as(parent))).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get(ONE, m.getId()).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get(SQUAD, w.team().getId()).with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/me/activate").with(as(parent))).andExpect(status().isOk())
                .andExpect(jsonPath("$.teamManager.active").value(false))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'TEAM_MANAGER')]").isEmpty());
    }

    @Test
    void anActiveAssignmentAddsOneTeamManagerCardAndTheAccessSaysActiveAndAnEndedOneDoesNot() throws Exception {
        assignMatch(w, stand, m);
        Person gone = account("Gail", "Gone");
        assignMatch(w, gone, match(w, hoursFromNow(-100)));

        mockMvc.perform(post("/api/v1/me/activate").with(as(stand))).andExpect(status().isOk())
                .andExpect(jsonPath("$.teamManager.active").value(true))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'TEAM_MANAGER')].landing").value("/account/team-manager"))
                .andExpect(jsonPath("$.teamManager.length()").value(1)); // no ids
        mockMvc.perform(post("/api/v1/me/activate").with(as(gone))).andExpect(jsonPath("$.teamManager.active").value(false));
    }

    // ------------------------------------------------------------------ rule 20: links

    private String links(String scoring, String streaming) {
        return "{\"scoringUrl\":" + (scoring == null ? "null" : "\"" + scoring + "\"") + ",\"streamingUrl\":"
                + (streaming == null ? "null" : "\"" + streaming + "\"") + "}";
    }

    private org.springframework.test.web.servlet.ResultActions putLinks(Person who, UUID matchId, String body) throws Exception {
        return mockMvc.perform(put(LINKS, matchId).with(as(who)).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void theLinksRoundTripThroughPutAndTheNextReadAndBlankClears() throws Exception {
        assignMatch(w, stand, m);

        putLinks(stand, m.getId(), links("https://scoring.example.com/m/1", "https://www.youtube.com/watch?v=abc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scoringUrl").value("https://scoring.example.com/m/1"))
                .andExpect(jsonPath("$.streamingUrl").value("https://www.youtube.com/watch?v=abc"));
        mockMvc.perform(get(ONE, m.getId()).with(as(stand)))
                .andExpect(jsonPath("$.scoringUrl").value("https://scoring.example.com/m/1"))
                .andExpect(jsonPath("$.streamingUrl").value("https://www.youtube.com/watch?v=abc"));
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isEqualTo("https://scoring.example.com/m/1");

        putLinks(stand, m.getId(), links("  ", null)).andExpect(status().isOk())
                .andExpect(jsonPath("$.scoringUrl").doesNotExist())
                .andExpect(jsonPath("$.streamingUrl").doesNotExist());
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isNull();
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getStreamingUrl()).isNull();
    }

    @Test
    void onlyHttpsLinksAreAcceptedAndNothingIsSavedOnARefusal() throws Exception {
        assignMatch(w, stand, m);
        putLinks(stand, m.getId(), links("https://ok.example.com/a", null)).andExpect(status().isOk());

        for (String bad : List.of("http://scoring.example.com/m", "javascript:alert(1)", "data:text/html,hi", "ftp://x.example.com",
                "not a link", "https://user:pw@example.com/x", "//example.com/x")) {
            // the other field carries a valid link so a refusal is the only reason for the 400
            putLinks(stand, m.getId(), links(bad, "https://ok.example.com/s")).andExpect(status().isBadRequest());
            putLinks(stand, m.getId(), links("https://ok.example.com/a", bad)).andExpect(status().isBadRequest());
        }
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isEqualTo("https://ok.example.com/a");
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getStreamingUrl()).isNull();
    }

    @Test
    void aLinkOverOneThousandAndTwentyFourCharactersIsA400AndExactlyThatLengthIsAccepted() throws Exception {
        assignMatch(w, stand, m);
        String prefix = "https://example.com/";
        String exactly = prefix + "a".repeat(1024 - prefix.length());
        String over = exactly + "b";

        putLinks(stand, m.getId(), links(exactly, null)).andExpect(status().isOk());
        putLinks(stand, m.getId(), links(over, exactly)).andExpect(status().isBadRequest());
        putLinks(stand, m.getId(), links(exactly, over)).andExpect(status().isBadRequest());
    }

    @Test
    void theLinksRouteIs403AfterTheWindowAnd404WhenNotAssignedAndTheLinksAreUntouched() throws Exception {
        Match old = match(w, hoursFromNow(-30));
        old.setScoringUrl("https://keep.example.com/me");
        matchRepository.save(old);
        assignMatch(w, stand, old);
        Person stranger = account("Sue", "Stranger");

        putLinks(stand, old.getId(), links("https://new.example.com/x", null)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("TEAM_MANAGER_ACCESS_ENDED"));
        putLinks(stranger, m.getId(), links("https://new.example.com/x", null)).andExpect(status().isNotFound());
        putLinks(stand, m.getId(), links("https://new.example.com/x", null)).andExpect(status().isNotFound()); // not assigned to m
        assertThat(matchRepository.findById(old.getId()).orElseThrow().getScoringUrl()).isEqualTo("https://keep.example.com/me");
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isNull();
    }

    @Test
    void aStandingManagerMayAlsoSetTheLinksOfAMatchOfTheirTeam() throws Exception {
        assignSeason(w, standing);

        putLinks(standing, m.getId(), links("https://scoring.example.com/s", null)).andExpect(status().isOk());

        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isEqualTo("https://scoring.example.com/s");
    }

    @Test
    void savingLinksChangesOnlyTheTwoLinkFieldsOfTheMatch() throws Exception {
        assignMatch(w, stand, m);
        Match before = matchRepository.findById(m.getId()).orElseThrow();
        Object[] snapshot = {before.getVenue(), before.getMatchDate(), before.isActive(), before.getHomeTeamId(),
                before.getAwayTeamName(), before.getSeasonId(), before.getLeagueId(), before.getClubId()};

        putLinks(stand, m.getId(), links("https://scoring.example.com/a", "https://stream.example.com/b")).andExpect(status().isOk());

        Match after = matchRepository.findById(m.getId()).orElseThrow();
        assertThat(new Object[] {after.getVenue(), after.getMatchDate(), after.isActive(), after.getHomeTeamId(),
                after.getAwayTeamName(), after.getSeasonId(), after.getLeagueId(), after.getClubId()}).containsExactly(snapshot);
        // the side the manager reads is untouched too
        assertThat(sideRepository.findByMatchIdAndTeamId(m.getId(), w.team().getId())).isPresent();
        assertThat(sidePlayerRepository.findByMatchSideIdOrderByBattingOrderAsc(side.getId())).hasSize(3);
    }
}
