package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/164, the strip on the Matches and Team Selection cards (acceptance 10): the standing manager's name, "Name" with
 * kind MATCH for an on-the-day one, an empty list when nobody is assigned (the client shows "-"), ended assignments still
 * listed (decided 2026-12-05), a derby split per side, and nothing but a name, kind, team and end of access in each entry.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class TeamManagerStripsIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private World w;
    private Person admin;
    private Person stand;
    private Person standing;

    @BeforeEach
    void fixture() {
        w = world();
        admin = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        stand = account("Sam", "Stand");
        standing = account("Sol", "Standing");
    }

    private JsonNode matchesPage() throws Exception {
        return json(mockMvc.perform(get("/api/v1/manage/clubs/{c}/matches?seasonId={s}&size=50", w.club().getId(), w.season().getId())
                        .with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("content");
    }

    private JsonNode card(JsonNode page, Match m) {
        for (JsonNode node : page) {
            if (node.get("id").asText().equals(m.getId().toString())) {
                return node;
            }
        }
        throw new AssertionError("match " + m.getId() + " is not on the page");
    }

    private static List<String> names(JsonNode strips) {
        List<String> names = new ArrayList<>();
        strips.forEach(s -> names.add(s.get("name").asText()));
        return names;
    }

    @Test
    void theMatchesCardListsTheStandingManagerBeforeTheOnTheDayOneAndNothingElseAboutThem() throws Exception {
        Match m = match(w, hoursFromNow(48));
        Match nobody = match(w, hoursFromNow(72));
        assignMatch(w, stand, m);
        assignSeason(w, standing);

        JsonNode page = matchesPage();

        JsonNode strips = card(page, m).get("teamManagers");
        assertThat(names(strips)).containsExactly("Sol Standing", "Sam Stand");
        assertThat(strips.get(0).get("kind").asText()).isEqualTo("SEASON");
        assertThat(strips.get(1).get("kind").asText()).isEqualTo("MATCH");
        assertThat(keys(strips.get(1))).containsExactlyInAnyOrder("teamId", "name", "kind", "activeUntil");
        assertThat(strips.get(1).get("teamId").asText()).isEqualTo(w.team().getId().toString());
        assertThat(strips.get(1).get("activeUntil").asText()).isNotBlank();
        assertThat(strips.get(0).get("activeUntil").asText()).isNotBlank(); // the season ends in 60 days
        // the standing manager shows on every match of the team; a match with no on-the-day manager lists only them
        assertThat(names(card(page, nobody).get("teamManagers"))).containsExactly("Sol Standing");
        assertThat(allTextValues(strips)).noneMatch(v -> v.contains("@"));
    }

    @Test
    void aMatchWithNobodyAssignedHasAnEmptyStripAndOnlyOurSidesManagersAreEverShown() throws Exception {
        Match m = match(w, hoursFromNow(48));
        Match other = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.opposition().getId())
                .awayTeamName("Occasionals").seasonId(w.season().getId()).matchDate(hoursFromNow(50)).venue("V").active(true).build());
        // someone looks after the 2nd XI for the season only
        assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(standing.getId())
                .teamId(w.opposition().getId()).kind(TeamManagerKind.SEASON).seasonId(w.season().getId()).build());

        JsonNode page = matchesPage();

        assertThat(card(page, m).get("teamManagers")).isEmpty();
        assertThat(names(card(page, other).get("teamManagers"))).containsExactly("Sol Standing");
    }

    @Test
    void anEndedAssignmentStillShowsOnAPastMatchWithItsEndOfAccess() throws Exception {
        Match past = match(w, hoursFromNow(-100));
        assignMatch(w, stand, past);

        JsonNode strips = card(matchesPage(), past).get("teamManagers");

        assertThat(names(strips)).containsExactly("Sam Stand");
        assertThat(java.time.Instant.parse(strips.get(0).get("activeUntil").asText())).isBefore(java.time.Instant.now());
    }

    @Test
    void theSingleMatchReadCarriesTheSameStrip() throws Exception {
        Match m = match(w, hoursFromNow(48));
        assignMatch(w, stand, m);

        JsonNode one = json(mockMvc.perform(get("/api/v1/manage/clubs/{c}/matches/{m}", w.club().getId(), m.getId()).with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        assertThat(names(one.get("teamManagers"))).containsExactly("Sam Stand");
    }

    @Test
    void aDerbyOfTwoOfTheClubsTeamsSplitsTheStripPerSideOnTeamSelection() throws Exception {
        Match derby = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(w.opposition().getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(48)).venue("V").active(true).build());
        side(derby, w.team(), false, true);
        side(derby, w.opposition(), false, true);
        assignMatch(w, stand, derby); // looks after our 1st XI
        assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(standing.getId())
                .teamId(w.opposition().getId()).kind(TeamManagerKind.MATCH).matchId(derby.getId()).build());

        JsonNode overview = json(mockMvc.perform(get("/api/v1/manage/clubs/{c}/team-selection?seasonId={s}", w.club().getId(), w.season().getId())
                        .with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        JsonNode card = null;
        for (JsonNode match : overview.get("matches")) {
            if (match.get("matchId").asText().equals(derby.getId().toString())) {
                card = match;
            }
        }
        assertThat(card).isNotNull();
        for (JsonNode side : card.get("sides")) {
            UUID teamId = UUID.fromString(side.get("teamId").asText());
            if (teamId.equals(w.team().getId())) {
                assertThat(names(side.get("teamManagers"))).containsExactly("Sam Stand");
            } else {
                assertThat(names(side.get("teamManagers"))).containsExactly("Sol Standing");
            }
        }
        assertThat(card.get("sides")).hasSize(2);
    }
}
