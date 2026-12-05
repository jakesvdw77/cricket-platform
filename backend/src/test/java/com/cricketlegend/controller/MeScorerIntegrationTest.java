package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeaguePlayingConditions;
import com.cricketlegend.domain.LeagueSource;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.Team;
import com.cricketlegend.repository.LeaguePlayingConditionsRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165 Test Plan, the person side {@code /api/v1/me/scorer/**} through real HTTP and real Postgres: who can read what
 * (own match 200, another match 404, after the window 403 SCORER_ACCESS_ENDED, an unrelated person 404, a team manager
 * assignment or a Scorer grant opens nothing), the sides rules (both sides of a derby, the opposition name only, an
 * unannounced side sends no names, numbers or markers, the batting order whatever the show-batting-order setting says), the
 * links, and the binding privacy tests: the exact JSON key set of every payload, the absence of any contact, plan or notes key,
 * and Cache-Control private, no-store on every response.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MeScorerIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String LIST = "/api/v1/me/scorer/matches";
    private static final String ONE = "/api/v1/me/scorer/matches/{m}";
    private static final String LINKS = "/api/v1/me/scorer/matches/{m}/links";

    /** Any key containing one of these (case-insensitively) is a leak, except inside the league's playing conditions. */
    private static final List<String> FORBIDDEN_FRAGMENTS = List.of(
            "phone", "email", "contact", "dateofbirth", "dob", "birth", "address", "medical", "personid", "parent", "guardian",
            "bowlingplan", "battingplan", "plan", "notes", "photo", "playerprofile", "playerid");

    @Autowired private ScorerAssignmentRepository scorerRepository;
    @Autowired private LeagueRepository leagueRepository;
    @Autowired private LeaguePlayingConditionsRepository conditionsRepository;

    private World w;
    private Person sam; // the scorer
    private PlayerProfile ann; // adult, shirt 7
    private PlayerProfile bob; // adult, no number
    private PlayerProfile kid; // junior
    private PlayerProfile cal; // adult, twelfth man
    private Match m;
    private MatchSide side;

    @BeforeEach
    void fixture() {
        w = world();
        sam = account("Sam", "Scorer");
        ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        bob = adult(w, "Bob", "Beta", null, null);
        kid = junior(w, "Kim", "Kid", "0832222222", "Karen Kid", "0843333333");
        cal = adult(w, "Cal", "Gamma", "0854444444", 12);
        squad(w, w.team(), ann, bob, kid, cal);
        m = match(w, hoursFromNow(48));
        side = side(m, w.team(), true, true, kid, ann, bob); // batting order: Kim, Ann, Bob
        side.setCaptainPlayerId(ann.getId());
        side.setWicketKeeperPlayerId(kid.getId());
        side.setTwelfthManPlayerId(cal.getId());
        sideRepository.save(side);
    }

    private ScorerAssignment scorerOf(Person who, Match match) {
        return scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(match.getId()).personId(who.getId()).build());
    }

    private String body(Person who, String url, Object... args) throws Exception {
        return mockMvc.perform(get(url, args).with(as(who))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private static List<String> names(JsonNode lineup) {
        List<String> names = new ArrayList<>();
        lineup.forEach(p -> names.add(p.get("name").asText()));
        return names;
    }

    private JsonNode sideNamed(JsonNode match, String teamName) {
        for (JsonNode s : match.get("sides")) {
            if (s.get("teamName").asText().equals(teamName)) {
                return s;
            }
        }
        throw new AssertionError("no side " + teamName);
    }

    // ------------------------------------------------------------------ privacy (binding)

    @Test
    void theMatchPayloadHasExactlyTheDocumentedKeysAtEveryLevel() throws Exception {
        scorerOf(sam, m);

        JsonNode node = json(body(sam, ONE, m.getId()));

        assertThat(keys(node)).containsExactlyInAnyOrder(
                "matchId", "date", "time", "phase", "status", "venue", "playingAreaName", "playingAreaLatitude",
                "playingAreaLongitude", "playingAreaAccessLatitude", "playingAreaAccessLongitude", "playingAreaAccessNote",
                "league", "season", "sides", "playingConditions", "scoringUrl", "streamingUrl", "accessEndsAt");
        assertThat(keys(node.get("sides").get(0))).containsExactlyInAnyOrder(
                "teamName", "logoUrl", "home", "announced", "lineupOnRecord", "lineup");
        assertThat(keys(node.get("sides").get(0).get("lineup").get(0))).containsExactlyInAnyOrder(
                "position", "name", "shirtNumber", "captain", "wicketkeeper", "twelfthMan");
        assertThat(keys(node.get("playingConditions"))).containsExactlyInAnyOrder("leagueName", "seasonLabel", "uploadedAt", "conditions");
        assertThat(keys(node.get("season"))).containsExactlyInAnyOrder("id", "name");
    }

    @Test
    void theListRowHasExactlyTheDocumentedKeys() throws Exception {
        scorerOf(sam, m);

        JsonNode rows = json(body(sam, LIST));

        assertThat(rows).hasSize(1);
        assertThat(keys(rows.get(0))).containsExactlyInAnyOrder(
                "matchId", "date", "time", "phase", "home", "away", "leagueName", "venue", "accessEndsAt");
        assertThat(keys(rows.get(0).get("home"))).containsExactlyInAnyOrder("name", "logoUrl");
    }

    @Test
    void noContactPlanNotesDobAddressMedicalOrPersonKeyExistsInAnyResponseAndNoSuchValueEither() throws Exception {
        // a league with conditions would legitimately carry "...Notes" keys of its own, so it is checked separately below
        scorerOf(sam, m);
        String links = "{\"scoringUrl\":\"https://scoring.example.com/m/1\",\"streamingUrl\":null}";
        String put = mockMvc.perform(put(LINKS, m.getId()).with(as(sam)).contentType(MediaType.APPLICATION_JSON).content(links))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

        for (JsonNode node : List.of(json(body(sam, ONE, m.getId())), json(body(sam, LIST)), json(put))) {
            for (String field : allFieldNames(node)) {
                String lower = field.toLowerCase(Locale.ROOT);
                assertThat(FORBIDDEN_FRAGMENTS).as("field %s", field).noneMatch(lower::contains);
            }
            for (String text : allTextValues(node)) {
                assertThat(text).doesNotContain("@").doesNotContain("0821111111").doesNotContain("0832222222").doesNotContain("0843333333")
                        .doesNotContain("MED-SECRET").doesNotContain("img.example.com").doesNotContain("Karen")
                        .doesNotContain(ann.getPersonId().toString()).doesNotContain(kid.getPersonId().toString())
                        .doesNotContain(ann.getId().toString()).doesNotContain(kid.getId().toString());
            }
        }
    }

    @Test
    void aLeaguesPlayingConditionsAreTheOnlyPlaceAKeyMayEndInNotes() throws Exception {
        League premier = leagueRepository.save(League.builder().clubId(w.club().getId()).name("Premier League")
                .source(LeagueSource.INTERNAL).maxPlayingXiSize(11).active(true).build());
        conditionsRepository.save(LeaguePlayingConditions.builder().leagueId(premier.getId()).seasonId(w.season().getId())
                .documentUrl("https://files.example.com/pc.pdf").uploadedAt(Instant.parse("2031-02-01T10:00:00Z"))
                .uploadedBy(UUID.randomUUID()).maxOversPerInnings(40).maxBallsPerOver(8).freeHitOnNoBall(false).powerplayOvers(10)
                .maxOversPerBowler(8).fieldingRestrictionsNotes("Five outside").allowSubstitutions(true).pointsForWin(4)
                .pointsForLoss(0).pointsForDraw(2).pointsForNoResult(1).pointsForForfeitWin(4).bonusPointsEnabled(true)
                .bonusBattingOversThreshold(30).bonusBowlingRestrictionPercentage(50).additionalNotes("Bring balls").build());
        m.setLeagueId(premier.getId());
        matchRepository.save(m);
        scorerOf(sam, m);

        JsonNode node = json(body(sam, ONE, m.getId()));

        assertThat(node.get("playingConditions").get("conditions").get("maxBallsPerOver").asInt()).isEqualTo(8);
        assertThat(node.get("league").get("name").asText()).isEqualTo("Premier League");
        ((com.fasterxml.jackson.databind.node.ObjectNode) node.get("playingConditions")).remove("conditions");
        for (String field : allFieldNames(node)) {
            String lower = field.toLowerCase(Locale.ROOT);
            assertThat(FORBIDDEN_FRAGMENTS).as("field %s", field).noneMatch(lower::contains);
        }
    }

    @Test
    void aJuniorInASideShowsOnlyTheirNameAndShirtAndMarkersNoParentOrGuardianAnything() throws Exception {
        scorerOf(sam, m);

        JsonNode lineup = json(body(sam, ONE, m.getId())).get("sides").get(0).get("lineup");

        JsonNode junior = lineup.get(0);
        assertThat(junior.get("name").asText()).isEqualTo("Kim Kid");
        assertThat(keys(junior)).containsExactlyInAnyOrder("position", "name", "shirtNumber", "captain", "wicketkeeper", "twelfthMan");
        assertThat(allTextValues(lineup)).noneMatch(v -> v.contains("Karen") || v.contains("083") || v.contains("084"));
    }

    @Test
    void everyScorerResponseIsPrivateAndNoStore() throws Exception {
        scorerOf(sam, m);

        for (ResultActions r : List.of(
                mockMvc.perform(get(ONE, m.getId()).with(as(sam))),
                mockMvc.perform(get(LIST).with(as(sam))),
                mockMvc.perform(put(LINKS, m.getId()).with(as(sam)).contentType(MediaType.APPLICATION_JSON).content("{}")))) {
            r.andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.allOf(
                            org.hamcrest.Matchers.containsString("no-store"), org.hamcrest.Matchers.containsString("private"))));
        }
    }

    // ------------------------------------------------------------------ the sides (rules 5, 14, 15)

    @Test
    void anAnnouncedSideSendsFullNamesShirtNumbersAndTheCaptainWicketkeeperAndTwelfthMarkersInBattingOrder() throws Exception {
        scorerOf(sam, m);

        JsonNode own = sideNamed(json(body(sam, ONE, m.getId())), "1st XI");

        assertThat(own.get("announced").asBoolean()).isTrue();
        assertThat(own.get("lineupOnRecord").asBoolean()).isTrue();
        assertThat(own.get("home").asBoolean()).isTrue();
        assertThat(names(own.get("lineup"))).containsExactly("Kim Kid", "Ann Alpha", "Bob Beta", "Cal Gamma");
        JsonNode lineup = own.get("lineup");
        assertThat(lineup.get(0).get("position").asInt()).isEqualTo(1);
        assertThat(lineup.get(0).get("wicketkeeper").asBoolean()).isTrue();
        assertThat(lineup.get(1).get("shirtNumber").asInt()).isEqualTo(7);
        assertThat(lineup.get(1).get("captain").asBoolean()).isTrue();
        assertThat(lineup.get(2).get("shirtNumber").isNull()).isTrue();
        assertThat(lineup.get(2).get("captain").asBoolean()).isFalse();
        assertThat(lineup.get(3).get("twelfthMan").asBoolean()).isTrue();
        assertThat(lineup.get(3).get("position").isNull()).isTrue();
        assertThat(lineup.get(3).get("shirtNumber").asInt()).isEqualTo(12);
    }

    @Test
    void theBattingOrderIsSentWhateverShowBattingOrderSays() throws Exception {
        side.setShowBattingOrder(false);
        sideRepository.save(side);
        scorerOf(sam, m);

        JsonNode own = sideNamed(json(body(sam, ONE, m.getId())), "1st XI");

        assertThat(names(own.get("lineup"))).containsExactly("Kim Kid", "Ann Alpha", "Bob Beta", "Cal Gamma");
        assertThat(own.get("lineup").get(0).get("position").asInt()).isEqualTo(1);
        assertThat(own.get("lineup").get(2).get("position").asInt()).isEqualTo(3);
    }

    @Test
    void anUnannouncedSideSendsNoNamesNumbersOrMarkersAtAll() throws Exception {
        side.setAnnounced(false);
        sideRepository.save(side);
        scorerOf(sam, m);

        String raw = body(sam, ONE, m.getId());
        JsonNode own = sideNamed(json(raw), "1st XI");

        assertThat(own.get("announced").asBoolean()).isFalse();
        assertThat(own.get("lineupOnRecord").asBoolean()).isTrue(); // the club holds this team's line-up, it is just not announced
        assertThat(own.get("lineup")).isEmpty();
        assertThat(raw).doesNotContain("Kim").doesNotContain("Ann").doesNotContain("Bob").doesNotContain("Cal")
                .doesNotContain("Alpha").doesNotContain("Gamma");
    }

    @Test
    void anOwnTeamWithNoSavedSideIsNotAnnouncedAndEmptyToo() throws Exception {
        Match bare = match(w, hoursFromNow(72));
        scorerOf(sam, bare);

        JsonNode own = sideNamed(json(body(sam, ONE, bare.getId())), "1st XI");

        assertThat(own.get("announced").asBoolean()).isFalse();
        assertThat(own.get("lineup")).isEmpty();
    }

    @Test
    void theOppositionTeamOfAnotherClubOrFreeTextIsNameOnlyWithNoLineupOnRecord() throws Exception {
        World elsewhere = world();
        Match vsOtherClub = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(elsewhere.team().getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(48)).venue("V").active(true).build());
        side(vsOtherClub, w.team(), true, true, ann);
        scorerOf(sam, m);
        scorerOf(sam, vsOtherClub);

        JsonNode freeText = sideNamed(json(body(sam, ONE, m.getId())), "Occasionals");
        JsonNode otherClub = sideNamed(json(body(sam, ONE, vsOtherClub.getId())), "1st XI");
        JsonNode sides = json(body(sam, ONE, vsOtherClub.getId())).get("sides");

        for (JsonNode opposition : List.of(freeText, sides.get(1))) {
            assertThat(opposition.get("lineupOnRecord").asBoolean()).isFalse();
            assertThat(opposition.get("announced").asBoolean()).isFalse();
            assertThat(opposition.get("lineup")).isEmpty();
        }
        assertThat(sides.get(0).get("lineupOnRecord").asBoolean()).isTrue(); // the club's own side is listed first
        assertThat(otherClub).isNotNull();
    }

    @Test
    void aDerbyReturnsBothSidesEachWithItsOwnLineupAndTheOwnTeamsFirst() throws Exception {
        PlayerProfile dee = adult(w, "Dee", "Delta", "0865555555", 3);
        squad(w, w.opposition(), dee);
        Match derby = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(w.opposition().getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(48)).venue("V").active(true).build());
        side(derby, w.team(), true, true, ann);
        side(derby, w.opposition(), true, true, dee);
        scorerOf(sam, derby);

        JsonNode sides = json(body(sam, ONE, derby.getId())).get("sides");

        assertThat(sides).hasSize(2);
        assertThat(sides.get(0).get("teamName").asText()).isEqualTo("1st XI");
        assertThat(names(sides.get(0).get("lineup"))).containsExactly("Ann Alpha");
        assertThat(sides.get(1).get("teamName").asText()).isEqualTo("2nd XI");
        assertThat(names(sides.get(1).get("lineup"))).containsExactly("Dee Delta");
        assertThat(sides.get(1).get("lineup").get(0).get("shirtNumber").asInt()).isEqualTo(3);
        assertThat(sides.get(1).get("home").asBoolean()).isFalse();
    }

    // ------------------------------------------------------------------ who can read what

    @Test
    void aScorerReadsTheirMatchButNotAnotherMatchAndAnUnknownMatchIs404() throws Exception {
        Match another = match(w, hoursFromNow(96));
        scorerOf(sam, m);

        mockMvc.perform(get(ONE, m.getId()).with(as(sam))).andExpect(status().isOk())
                .andExpect(jsonPath("$.matchId").value(m.getId().toString()))
                .andExpect(jsonPath("$.accessEndsAt").isNotEmpty());
        mockMvc.perform(get(ONE, another.getId()).with(as(sam))).andExpect(status().isNotFound());
        mockMvc.perform(get(ONE, UUID.randomUUID()).with(as(sam))).andExpect(status().isNotFound());
        json(body(sam, LIST)).forEach(r -> assertThat(r.get("matchId").asText()).isEqualTo(m.getId().toString()));
    }

    @Test
    void anUnrelatedPersonGets404AnEmptyListAndNoLoginGets401() throws Exception {
        scorerOf(sam, m);
        Person stranger = account("Sue", "Stranger");

        mockMvc.perform(get(ONE, m.getId()).with(as(stranger))).andExpect(status().isNotFound());
        mockMvc.perform(get(LIST).with(as(stranger))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(put(LINKS, m.getId()).with(as(stranger)).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isNotFound());
        mockMvc.perform(get(ONE, m.getId())).andExpect(status().isUnauthorized());
        mockMvc.perform(get(LIST)).andExpect(status().isUnauthorized());
        mockMvc.perform(put(LINKS, m.getId()).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isUnauthorized());
    }

    @Test
    void aTeamManagerAssignmentOrAScorerGrantNeverOpensTheScorerRead() throws Exception {
        Person teamManager = account("Tim", "Manager");
        assignMatch(w, teamManager, m);
        assignSeason(w, teamManager);
        Person grantHolder = withRole(SCORER_ROLE, ScopeType.CLUB, w.club().getId());
        Person manager = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());

        for (Person p : List.of(teamManager, grantHolder, manager)) {
            mockMvc.perform(get(ONE, m.getId()).with(as(p))).andExpect(status().isNotFound());
            mockMvc.perform(get(LIST).with(as(p))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
            mockMvc.perform(put(LINKS, m.getId()).with(as(p)).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isNotFound());
        }
    }

    @Test
    void aScorerAssignmentNeverOpensTheTeamManagerReads() throws Exception {
        scorerOf(sam, m);

        mockMvc.perform(get("/api/v1/me/team-manager/matches/{m}", m.getId()).with(as(sam))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/team-manager/teams/{t}/squad", w.team().getId()).with(as(sam))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/team-manager/matches").with(as(sam))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(get("/api/v1/manage/clubs/{c}/matches", w.club().getId()).with(as(sam))).andExpect(status().isForbidden());
    }

    @Test
    void aClubManagerWhoIsAlsoAScorerKeepsManageAndReachesTheScorerView() throws Exception {
        Person manager = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        scorerOf(manager, m);

        mockMvc.perform(get(ONE, m.getId()).with(as(manager))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/manage/clubs/{c}/matches", w.club().getId()).with(as(manager))).andExpect(status().isOk());
    }

    @Test
    void anAssignmentToAMatchOfAnotherClubInTheTableDoesNotOpenIt() throws Exception {
        World elsewhere = world();
        Match foreign = match(elsewhere, hoursFromNow(48));
        // a row whose club does not match its match's club is never honoured
        scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(foreign.getId()).personId(sam.getId()).build());

        mockMvc.perform(get(ONE, foreign.getId()).with(as(sam))).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ the window (rule 7)

    @Test
    void afterTheWindowEveryReadAndTheLinksPutIs403WithTheStableCodeAndTheMatchLeavesTheList() throws Exception {
        Match old = match(w, hoursFromNow(-25)); // the default window is 24 hours after the start
        old.setScoringUrl("https://keep.example.com/me");
        matchRepository.save(old);
        side(old, w.team(), true, true, ann);
        scorerOf(sam, old);

        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("SCORER_ACCESS_ENDED"));
        mockMvc.perform(put(LINKS, old.getId()).with(as(sam)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scoringUrl\":\"https://new.example.com/x\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("SCORER_ACCESS_ENDED"));
        mockMvc.perform(get(LIST).with(as(sam))).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        assertThat(matchRepository.findById(old.getId()).orElseThrow().getScoringUrl()).isEqualTo("https://keep.example.com/me");
    }

    @Test
    void aCancelledMatchEndsAccessAtOnce() throws Exception {
        Match gone = cancelled(w, hoursFromNow(48));
        scorerOf(sam, gone);

        mockMvc.perform(get(ONE, gone.getId()).with(as(sam))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("SCORER_ACCESS_ENDED"));
        mockMvc.perform(get(LIST).with(as(sam))).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void changingTheClubHoursChangesTheResultOnTheNextRequestForBothRolesSharingTheOneSetting() throws Exception {
        Match old = match(w, hoursFromNow(-30));
        scorerOf(sam, old);
        Person teamManager = account("Tim", "Manager");
        assignMatch(w, teamManager, old);

        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/me/team-manager/matches/{m}", old.getId()).with(as(teamManager))).andExpect(status().isForbidden());
        clubHours(w, 48);
        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/me/team-manager/matches/{m}", old.getId()).with(as(teamManager))).andExpect(status().isOk());
        clubHours(w, 1);
        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isForbidden());
    }

    @Test
    void reschedulingTheMatchMovesTheWindow() throws Exception {
        Match old = match(w, hoursFromNow(-30));
        scorerOf(sam, old);
        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isForbidden());

        old.setMatchDate(hoursFromNow(5));
        matchRepository.save(old);

        mockMvc.perform(get(ONE, old.getId()).with(as(sam))).andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ the list

    @Test
    void theListOrdersTheLiveAndUpcomingMatchesBySoonestStart() throws Exception {
        Match later = match(w, hoursFromNow(100));
        Match sooner = match(w, hoursFromNow(10));
        Match live = match(w, hoursFromNow(-2)); // started, inside its playing window and no result yet
        for (Match each : List.of(later, sooner, live)) {
            scorerOf(sam, each);
        }

        List<String> ids = new ArrayList<>();
        json(body(sam, LIST)).forEach(r -> ids.add(r.get("matchId").asText()));

        assertThat(ids).containsExactly(live.getId().toString(), sooner.getId().toString(), later.getId().toString());
    }

    // ------------------------------------------------------------------ links (rule 12)

    private String links(String scoring, String streaming) {
        return "{\"scoringUrl\":" + (scoring == null ? "null" : "\"" + scoring + "\"") + ",\"streamingUrl\":"
                + (streaming == null ? "null" : "\"" + streaming + "\"") + "}";
    }

    private ResultActions putLinks(Person who, UUID matchId, String body) throws Exception {
        return mockMvc.perform(put(LINKS, matchId).with(as(who)).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void theLinksRoundTripAndBlankClears() throws Exception {
        scorerOf(sam, m);

        putLinks(sam, m.getId(), links("https://scoring.example.com/m/1", "https://www.youtube.com/watch?v=abc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scoringUrl").value("https://scoring.example.com/m/1"))
                .andExpect(jsonPath("$.streamingUrl").value("https://www.youtube.com/watch?v=abc"));
        mockMvc.perform(get(ONE, m.getId()).with(as(sam))).andExpect(jsonPath("$.scoringUrl").value("https://scoring.example.com/m/1"));

        putLinks(sam, m.getId(), links("  ", null)).andExpect(status().isOk())
                .andExpect(jsonPath("$.scoringUrl").doesNotExist()).andExpect(jsonPath("$.streamingUrl").doesNotExist());
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isNull();
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getStreamingUrl()).isNull();
    }

    @Test
    void onlyHttpsLinksAreAcceptedAndBothAreValidatedBeforeEitherIsSet() throws Exception {
        scorerOf(sam, m);
        putLinks(sam, m.getId(), links("https://ok.example.com/a", "https://ok.example.com/s")).andExpect(status().isOk());

        for (String bad : List.of("http://scoring.example.com/m", "javascript:alert(1)", "data:text/html,hi", "ftp://x.example.com",
                "not a link", "https://user:pw@example.com/x", "//example.com/x")) {
            // a valid link in the other field changes nothing when this one is refused
            putLinks(sam, m.getId(), links("https://changed.example.com/a", bad)).andExpect(status().isBadRequest());
            putLinks(sam, m.getId(), links(bad, "https://changed.example.com/s")).andExpect(status().isBadRequest());
        }
        Match saved = matchRepository.findById(m.getId()).orElseThrow();
        assertThat(saved.getScoringUrl()).isEqualTo("https://ok.example.com/a");
        assertThat(saved.getStreamingUrl()).isEqualTo("https://ok.example.com/s");
    }

    @Test
    void aLinkOverOneThousandAndTwentyFourCharactersIsA400AndExactlyThatLengthIsAccepted() throws Exception {
        scorerOf(sam, m);
        String prefix = "https://example.com/";
        String exactly = prefix + "a".repeat(1024 - prefix.length());

        putLinks(sam, m.getId(), links(exactly, null)).andExpect(status().isOk());
        putLinks(sam, m.getId(), links(exactly + "b", exactly)).andExpect(status().isBadRequest());
        putLinks(sam, m.getId(), links(exactly, exactly + "b")).andExpect(status().isBadRequest());
    }

    @Test
    void savingLinksChangesOnlyTheTwoLinkFieldsAndNeverTheSide() throws Exception {
        scorerOf(sam, m);
        Match before = matchRepository.findById(m.getId()).orElseThrow();
        Object[] snapshot = {before.getVenue(), before.getMatchDate(), before.isActive(), before.getHomeTeamId(),
                before.getAwayTeamName(), before.getSeasonId(), before.getLeagueId(), before.getClubId()};

        putLinks(sam, m.getId(), links("https://scoring.example.com/a", "https://stream.example.com/b")).andExpect(status().isOk());

        Match after = matchRepository.findById(m.getId()).orElseThrow();
        assertThat(new Object[] {after.getVenue(), after.getMatchDate(), after.isActive(), after.getHomeTeamId(),
                after.getAwayTeamName(), after.getSeasonId(), after.getLeagueId(), after.getClubId()}).containsExactly(snapshot);
        assertThat(sidePlayerRepository.findByMatchSideIdOrderByBattingOrderAsc(side.getId())).hasSize(3);
        assertThat(sideRepository.findByMatchIdAndTeamId(m.getId(), w.team().getId()).orElseThrow().isAnnounced()).isTrue();
    }

    // ------------------------------------------------------------------ activate: the flag and the card

    @Test
    void anActiveAssignmentAddsOneMatchScorerCardAndTheFlagAndAnEndedOneDoesNot() throws Exception {
        scorerOf(sam, m);
        Person gone = account("Gail", "Gone");
        scorerOf(gone, match(w, hoursFromNow(-100)));
        Person teamManagerOnly = account("Tim", "Manager");
        assignMatch(w, teamManagerOnly, m);

        mockMvc.perform(post("/api/v1/me/activate").with(as(sam))).andExpect(status().isOk())
                .andExpect(jsonPath("$.scorer.active").value(true))
                .andExpect(jsonPath("$.teamManager.active").value(false))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'SCORER')].landing").value("/account/scorer"))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'SCORER')].title").value("Match Scorer"))
                .andExpect(jsonPath("$.scorer.length()").value(1)); // no ids
        mockMvc.perform(post("/api/v1/me/activate").with(as(gone))).andExpect(jsonPath("$.scorer.active").value(false))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'SCORER')]").isEmpty());
        mockMvc.perform(post("/api/v1/me/activate").with(as(teamManagerOnly))).andExpect(jsonPath("$.scorer.active").value(false))
                .andExpect(jsonPath("$.teamManager.active").value(true));
    }

    @Test
    void aPersonWhoIsBothATeamManagerAndAScorerGetsBothCards() throws Exception {
        scorerOf(sam, m);
        assignMatch(w, sam, m);

        mockMvc.perform(post("/api/v1/me/activate").with(as(sam))).andExpect(status().isOk())
                .andExpect(jsonPath("$.scorer.active").value(true))
                .andExpect(jsonPath("$.teamManager.active").value(true))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'SCORER')].landing").value("/account/scorer"))
                .andExpect(jsonPath("$.profiles[?(@.kind == 'TEAM_MANAGER')].landing").value("/account/team-manager"));
    }

    @Test
    void theOtherKeysOfTheTeamManagerReadAreUnchangedByTheScorerRole() throws Exception {
        scorerOf(sam, m);
        Person tm = account("Tim", "Manager");
        assignMatch(w, tm, m);

        Set<String> keys = keys(json(body(tm, "/api/v1/me/team-manager/matches/{m}", m.getId())));

        assertThat(keys).contains("lineup", "bowlingPlan", "notes").doesNotContain("sides");
    }
}
