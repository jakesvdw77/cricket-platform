package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.service.support.ScorerStrips;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165 rule 19 and acceptance 10, the Match Scorer strip on the Matches and Team Selection cards: the names (an
 * empty list when nobody is assigned, ended assignments still shown) on the page and on the single match read, nothing but a
 * name and the end of access in each entry, and a fixed number of statements however many matches the page holds.
 */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class ScorerStripsIntegrationTest extends AbstractTeamManagerIntegrationTest {

    @Autowired private ScorerAssignmentRepository scorerRepository;
    @Autowired private ScorerStrips scorerStrips;
    @Autowired private EntityManager entityManager;
    @Autowired private EntityManagerFactory entityManagerFactory;

    private World w;
    private Person admin;
    private Person sam;
    private Person tina;

    @BeforeEach
    void fixture() {
        w = world();
        admin = withRole(MANAGER_ROLE, ScopeType.CLUB, w.club().getId());
        sam = account("Sam", "Scorer");
        tina = account("Tina", "Tally");
    }

    private ScorerAssignment score(Person who, Match m) {
        return scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(m.getId()).personId(who.getId()).build());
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
    void theMatchesCardListsEveryScorerByNameAndAMatchWithNobodyHasAnEmptyStrip() throws Exception {
        Match m = match(w, hoursFromNow(48));
        Match nobody = match(w, hoursFromNow(72));
        score(tina, m);
        score(sam, m);

        JsonNode page = matchesPage();

        JsonNode strips = card(page, m).get("scorers");
        assertThat(names(strips)).containsExactly("Sam Scorer", "Tina Tally");
        assertThat(keys(strips.get(0))).containsExactlyInAnyOrder("name", "activeUntil");
        assertThat(strips.get(0).get("activeUntil").asText()).isNotBlank();
        assertThat(allTextValues(strips)).noneMatch(v -> v.contains("@") || v.equals(sam.getId().toString()));
        assertThat(card(page, nobody).get("scorers")).isEmpty();
    }

    @Test
    void anEndedAssignmentStillShowsOnAPastMatchWithItsEndOfAccess() throws Exception {
        Match past = match(w, hoursFromNow(-100));
        score(sam, past);

        JsonNode strips = card(matchesPage(), past).get("scorers");

        assertThat(names(strips)).containsExactly("Sam Scorer");
        assertThat(java.time.Instant.parse(strips.get(0).get("activeUntil").asText())).isBefore(java.time.Instant.now());
    }

    @Test
    void theSingleMatchReadCarriesTheSameStrip() throws Exception {
        Match m = match(w, hoursFromNow(48));
        score(sam, m);

        JsonNode one = json(mockMvc.perform(get("/api/v1/manage/clubs/{c}/matches/{m}", w.club().getId(), m.getId()).with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        assertThat(names(one.get("scorers"))).containsExactly("Sam Scorer");
    }

    @Test
    void teamSelectionCarriesTheSameScorerStripOnBothSidesOfADerby() throws Exception {
        Match derby = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(w.opposition().getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(48)).venue("V").active(true).build());
        side(derby, w.team(), false, true);
        side(derby, w.opposition(), false, true);
        score(sam, derby);

        JsonNode overview = json(mockMvc.perform(get("/api/v1/manage/clubs/{c}/team-selection?seasonId={s}", w.club().getId(), w.season().getId())
                        .with(as(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        JsonNode card = null;
        for (JsonNode node : overview.get("matches")) {
            if (node.get("matchId").asText().equals(derby.getId().toString())) {
                card = node;
            }
        }
        assertThat(card).isNotNull();
        assertThat(card.get("sides")).hasSize(2);
        for (JsonNode side : card.get("sides")) {
            assertThat(names(side.get("scorers"))).containsExactly("Sam Scorer");
        }
    }

    @Test
    void theStripLoadsInAFixedNumberOfStatementsWhateverTheNumberOfMatches() {
        List<Match> few = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            Match m = match(w, hoursFromNow(10 + i));
            score(sam, m);
            few.add(m);
        }
        long small = statementsFor(few);

        List<Match> many = new ArrayList<>(few);
        for (int i = 0; i < 18; i++) {
            Match m = match(w, hoursFromNow(30 + i));
            score(i % 2 == 0 ? sam : tina, m);
            score(admin, m);
            many.add(m);
        }
        long large = statementsFor(many);

        assertThat(small).isPositive();
        assertThat(large).isEqualTo(small);
    }

    private long statementsFor(List<Match> matches) {
        entityManager.flush();
        entityManager.clear();
        org.hibernate.stat.Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        assertThat(statistics.isStatisticsEnabled()).isTrue();
        statistics.clear();
        ScorerStrips.Result result = scorerStrips.load(matches.stream().map(Match::getId).toList());
        assertThat(result.forMatch(matches.get(0).getId())).isNotEmpty();
        return statistics.getPrepareStatementCount();
    }
}
