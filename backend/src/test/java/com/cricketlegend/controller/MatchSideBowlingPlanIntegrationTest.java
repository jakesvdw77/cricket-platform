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
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.MatchSideBowlingPlan;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayingRole;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Section;
import com.cricketlegend.repository.MatchSideBowlingPlanRepository;
import java.util.ArrayList;
import java.util.List;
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
 * docs/specs/164 rule 16 and the Test Plan's "Bowling plan" section, through real HTTP and Postgres: the plan accepts rows
 * only for XI players (not the twelfth man), refuses a duplicate or 12 rows, keeps order, clears on an empty list, drops a
 * row when the player leaves the XI, is untouched by announce and un-announce; GET needs SELECTION_VIEW and PUT needs
 * SELECTION_MANAGE with section reach. The two endpoints also sit in {@link PermissionMatrixIntegrationTest}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MatchSideBowlingPlanIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final String PLAN = "/api/v1/manage/clubs/{c}/matches/{m}/sides/{s}/bowling-plan";

    @Autowired private MatchSideBowlingPlanRepository planRepository;

    private World w;
    private Match m;
    private MatchSide side;
    private PlayerProfile ann;
    private PlayerProfile bob;
    private PlayerProfile cal;
    private PlayerProfile dee; // the twelfth man
    private Person coordinator;
    private Person viewer;

    @BeforeEach
    void fixture() {
        w = world();
        m = match(w, hoursFromNow(48));
        ann = adult(w, "Ann", "Alpha", "0821111111", 1);
        bob = adult(w, "Bob", "Beta", "0822222222", 2);
        cal = adult(w, "Cal", "Gamma", "0823333333", 3);
        dee = adult(w, "Dee", "Delta", "0824444444", 4);
        squad(w, w.team(), ann, bob, cal, dee);
        side = side(m, w.team(), true, true, ann, bob, cal);
        sidePlayerRepository.save(MatchSidePlayer.builder().matchSideId(side.getId()).playerProfileId(dee.getId())
                .battingOrder(null).role(PlayingRole.BATSMAN).build());
        side.setTwelfthManPlayerId(dee.getId());
        sideRepository.save(side);
        coordinator = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        viewer = withRole(VIEWER_ROLE, ScopeType.CLUB, w.club().getId());
    }

    private static String row(UUID playerId, Integer overs, String note) {
        return "{\"playerId\":\"" + playerId + "\"" + (overs == null ? "" : ",\"plannedOvers\":" + overs)
                + (note == null ? "" : ",\"note\":\"" + note + "\"") + "}";
    }

    private static String rows(String... rows) {
        return "{\"rows\":[" + String.join(",", rows) + "]}";
    }

    private ResultActions putPlan(Person who, String body) throws Exception {
        return mockMvc.perform(put(PLAN, w.club().getId(), m.getId(), side.getId()).with(as(who))
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions getPlan(Person who) throws Exception {
        return mockMvc.perform(get(PLAN, w.club().getId(), m.getId(), side.getId()).with(as(who)));
    }

    // ------------------------------------------------------------------ save, order and read

    @Test
    void thePlanIsSavedInTheOrderGivenWithOversAndNotesAndReadBackByAViewer() throws Exception {
        putPlan(coordinator, rows(row(bob.getId(), 4, "Opens, pace"), row(ann.getId(), null, null), row(cal.getId(), 10, " Death overs ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rows.length()").value(3))
                .andExpect(jsonPath("$.rows[0].playerId").value(bob.getId().toString()))
                .andExpect(jsonPath("$.rows[0].firstName").value("Bob"))
                .andExpect(jsonPath("$.rows[0].plannedOvers").value(4))
                .andExpect(jsonPath("$.rows[0].note").value("Opens, pace"))
                .andExpect(jsonPath("$.rows[1].playerId").value(ann.getId().toString()))
                .andExpect(jsonPath("$.rows[1].plannedOvers").doesNotExist())
                .andExpect(jsonPath("$.rows[2].note").value("Death overs"));

        getPlan(viewer).andExpect(status().isOk())
                .andExpect(jsonPath("$.rows[0].lastName").value("Beta"))
                .andExpect(jsonPath("$.rows[1].lastName").value("Alpha"))
                .andExpect(jsonPath("$.rows[2].lastName").value("Gamma"));
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).extracting(MatchSideBowlingPlan::getPosition)
                .containsExactly(1, 2, 3);
    }

    @Test
    void aSecondPutReplacesTheWholePlanAndAnEmptyListOrNoBodyClearsIt() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 4, null), row(bob.getId(), 4, null))).andExpect(status().isOk());
        putPlan(coordinator, rows(row(cal.getId(), 2, null))).andExpect(status().isOk()).andExpect(jsonPath("$.rows.length()").value(1));
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).extracting(MatchSideBowlingPlan::getPlayerId)
                .containsExactly(cal.getId());

        putPlan(coordinator, "{\"rows\":[]}").andExpect(status().isOk()).andExpect(jsonPath("$.rows").isEmpty());
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).isEmpty();

        putPlan(coordinator, rows(row(ann.getId(), 4, null))).andExpect(status().isOk());
        mockMvc.perform(put(PLAN, w.club().getId(), m.getId(), side.getId()).with(as(coordinator))).andExpect(status().isOk());
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).isEmpty();
    }

    @Test
    void aSideWithNoPlanReadsAsAnEmptyList() throws Exception {
        getPlan(viewer).andExpect(status().isOk()).andExpect(jsonPath("$.rows").isEmpty());
    }

    // ------------------------------------------------------------------ the XI rule

    @Test
    void onlyPlayersOfTheXiMayBowlNotTheTwelfthManNorAnOutsiderOfTheSquad() throws Exception {
        PlayerProfile outsider = adult(w, "Otto", "Outside", "0825555555", 9);
        squad(w, w.team(), outsider);

        putPlan(coordinator, rows(row(dee.getId(), 4, null))).andExpect(status().isConflict());
        putPlan(coordinator, rows(row(ann.getId(), 4, null), row(outsider.getId(), 4, null))).andExpect(status().isConflict());
        putPlan(coordinator, rows(row(UUID.randomUUID(), 4, null))).andExpect(status().isConflict());

        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).isEmpty();
    }

    @Test
    void aDuplicatePlayerAndMoreThanElevenRowsAre400() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 4, null), row(ann.getId(), 3, null))).andExpect(status().isBadRequest());
        List<String> twelve = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            twelve.add(row(UUID.randomUUID(), null, null));
        }
        putPlan(coordinator, rows(twelve.toArray(new String[0]))).andExpect(status().isBadRequest());
        putPlan(coordinator, "{\"rows\":[{\"plannedOvers\":4}]}").andExpect(status().isBadRequest()); // no playerId

        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).isEmpty();
    }

    @Test
    void elevenRowsFromAFullXiAreAccepted() throws Exception {
        List<PlayerProfile> xi = new ArrayList<>();
        for (int i = 0; i < 11; i++) {
            xi.add(adult(w, "P" + i, "Full", "0820000000", 20 + i));
        }
        squad(w, w.team(), xi.toArray(new PlayerProfile[0]));
        Match full = match(w, hoursFromNow(72));
        MatchSide fullSide = side(full, w.team(), false, true, xi.toArray(new PlayerProfile[0]));
        String[] all = xi.stream().map(p -> row(p.getId(), 4, null)).toArray(String[]::new);

        mockMvc.perform(put(PLAN, w.club().getId(), full.getId(), fullSide.getId()).with(as(coordinator))
                        .contentType(MediaType.APPLICATION_JSON).content(rows(all)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rows.length()").value(11));
    }

    @Test
    void oversOutsideOneToFiftyAndANoteOverEightyCharactersAre400WhileTheBoundariesPass() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 0, null))).andExpect(status().isBadRequest());
        putPlan(coordinator, rows(row(ann.getId(), 51, null))).andExpect(status().isBadRequest());
        putPlan(coordinator, rows(row(ann.getId(), -3, null))).andExpect(status().isBadRequest());
        putPlan(coordinator, rows(row(ann.getId(), 4, "x".repeat(81)))).andExpect(status().isBadRequest());

        putPlan(coordinator, rows(row(ann.getId(), 1, "x".repeat(80)), row(bob.getId(), 50, null))).andExpect(status().isOk());
        putPlan(coordinator, rows(row(ann.getId(), 4, "   "))).andExpect(status().isOk()).andExpect(jsonPath("$.rows[0].note").doesNotExist());
    }

    // ------------------------------------------------------------------ the plan follows the XI

    @Test
    void aPlayerWhoLeavesTheXiLeavesThePlanAndTheGapIsClosed() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 4, null), row(bob.getId(), 3, "Spin"), row(cal.getId(), 2, null))).andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/manage/clubs/{c}/matches/{m}/sides/{s}/players/{p}/remove?keepAnnounced=true",
                        w.club().getId(), m.getId(), side.getId(), bob.getId()).with(as(coordinator)))
                .andExpect(status().isOk());

        List<MatchSideBowlingPlan> plan = planRepository.findByMatchSideIdOrderByPosition(side.getId());
        assertThat(plan).extracting(MatchSideBowlingPlan::getPlayerId).containsExactly(ann.getId(), cal.getId());
        assertThat(plan).extracting(MatchSideBowlingPlan::getPosition).containsExactly(1, 2);
        assertThat(plan.get(1).getPlannedOvers()).isEqualTo(2);
    }

    @Test
    void namingABowlerAsTwelfthManDropsThemFromThePlan() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 4, null), row(bob.getId(), 3, null))).andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/manage/clubs/{c}/matches/{m}/sides/{s}", w.club().getId(), m.getId(), side.getId())
                        .with(as(coordinator)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"twelfthManPlayerId\":\"" + bob.getId() + "\"}"))
                .andExpect(status().isOk());

        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).extracting(MatchSideBowlingPlan::getPlayerId)
                .containsExactly(ann.getId());
    }

    @Test
    void announceAndUnannounceNeverTouchThePlanAndSavingThePlanNeverUnannounces() throws Exception {
        putPlan(coordinator, rows(row(ann.getId(), 4, "Opens"), row(bob.getId(), 3, null))).andExpect(status().isOk());
        assertThat(sideRepository.findById(side.getId()).orElseThrow().isAnnounced()).isTrue(); // saving the plan did not un-announce

        mockMvc.perform(post("/api/v1/manage/clubs/{c}/matches/{m}/sides/{s}/unannounce", w.club().getId(), m.getId(), side.getId())
                        .with(as(coordinator)))
                .andExpect(status().isOk());
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).hasSize(2);

        MatchSide again = sideRepository.findById(side.getId()).orElseThrow();
        again.setAnnounced(false);
        sideRepository.save(again);
        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).hasSize(2);
        getPlan(viewer).andExpect(jsonPath("$.rows.length()").value(2));
    }

    // ------------------------------------------------------------------ permissions and ids

    @Test
    void putNeedsSelectionManageAndGetNeedsSelectionViewForEachBuiltInRole() throws Exception {
        Person scorer = withRole(SCORER_ROLE, ScopeType.CLUB, w.club().getId());
        Person nobody = account("No", "Grant");
        Person teamManagerRole = withRole(TEAM_MANAGER_ROLE, ScopeType.CLUB, w.club().getId());

        putPlan(viewer, rows(row(ann.getId(), 4, null))).andExpect(status().isForbidden());
        putPlan(viewer, "{\"rows\":[]}").andExpect(status().isForbidden());
        putPlan(scorer, rows(row(ann.getId(), 4, null))).andExpect(status().isForbidden());
        putPlan(nobody, rows(row(ann.getId(), 4, null))).andExpect(status().isForbidden());
        putPlan(teamManagerRole, rows(row(ann.getId(), 4, null))).andExpect(status().isOk());

        getPlan(viewer).andExpect(status().isOk());
        getPlan(teamManagerRole).andExpect(status().isOk());
        getPlan(scorer).andExpect(status().isForbidden());
        getPlan(nobody).andExpect(status().isForbidden());
        mockMvc.perform(get(PLAN, w.club().getId(), m.getId(), side.getId())).andExpect(status().isUnauthorized());
    }

    @Test
    void aSectionGrantOnAnotherSectionHasNoReachAndAViewerCannotChangeTheSavedPlan() throws Exception {
        Section other = section(w.club(), "Juniors");
        Person elsewhere = withRole(COORDINATOR_ROLE, ScopeType.SECTION, other.getId());
        putPlan(coordinator, rows(row(ann.getId(), 4, null))).andExpect(status().isOk());

        putPlan(elsewhere, rows(row(bob.getId(), 4, null))).andExpect(status().isForbidden());
        getPlan(elsewhere).andExpect(status().isForbidden());
        putPlan(viewer, "{\"rows\":[]}").andExpect(status().isForbidden());

        assertThat(planRepository.findByMatchSideIdOrderByPosition(side.getId())).extracting(MatchSideBowlingPlan::getPlayerId)
                .containsExactly(ann.getId());
    }

    @Test
    void aSideNotOnTheMatchAndAMatchOfAnotherClubAre404() throws Exception {
        Match other = match(w, hoursFromNow(10));
        World elsewhere = world();
        Match foreign = match(elsewhere, hoursFromNow(10));

        mockMvc.perform(get(PLAN, w.club().getId(), other.getId(), side.getId()).with(as(coordinator))).andExpect(status().isNotFound());
        mockMvc.perform(put(PLAN, w.club().getId(), other.getId(), side.getId()).with(as(coordinator))
                .contentType(MediaType.APPLICATION_JSON).content("{\"rows\":[]}")).andExpect(status().isNotFound());
        mockMvc.perform(get(PLAN, w.club().getId(), foreign.getId(), side.getId()).with(as(coordinator))).andExpect(status().isNotFound());
        mockMvc.perform(get(PLAN, w.club().getId(), m.getId(), UUID.randomUUID()).with(as(coordinator))).andExpect(status().isNotFound());
    }
}
