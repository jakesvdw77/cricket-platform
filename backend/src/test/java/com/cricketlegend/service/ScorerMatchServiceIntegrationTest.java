package com.cricketlegend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.controller.AbstractTeamManagerIntegrationTest;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.dto.AddScorerRequest;
import com.cricketlegend.dto.ScorerMatchDto;
import com.cricketlegend.dto.ScorerMatchSummaryDto;
import com.cricketlegend.dto.ScorerPlayerDto;
import com.cricketlegend.dto.ScorerSideDto;
import com.cricketlegend.dto.ScorerStripDto;
import com.cricketlegend.dto.UpdateScorerLinksRequest;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ScorerAccessEndedException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165 rules 6, 12, 14 and 15 at the service level, against real Postgres: the shape of the response records (the
 * golden key sets and the absence of any contact, plan or notes component, so a new field fails here before it can reach a
 * client), the shirt number precedence, the sides rules, the links rule at the service seam (both validated before either is
 * set) and the audit log lines (one INFO line per assign, remove, list, match read and links save, with ids and counts only).
 * The HTTP shape and privacy of the payload are in {@code MeScorerIntegrationTest}.
 */
@SpringBootTest
@org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class ScorerMatchServiceIntegrationTest extends AbstractTeamManagerIntegrationTest {

    private static final List<String> LOGGERS = List.of(
            "com.cricketlegend.service.impl.ScorerMatchServiceImpl", "com.cricketlegend.service.impl.ScorerAssignmentServiceImpl",
            "com.cricketlegend.service.support.ScorerAccess");

    @MockitoBean private KeycloakProvisioningService keycloak;
    @Autowired private ScorerMatchService service;
    @Autowired private ScorerAssignmentService assignmentService;
    @Autowired private ScorerAssignmentRepository scorerRepository;
    @Autowired private jakarta.persistence.EntityManager entityManager;
    @Autowired private com.cricketlegend.repository.TeamSquadMemberRepository teamSquadRepository;

    private World w;
    private Person sam;
    private TestingAuthenticationToken samAuth;
    private final ListAppender<ILoggingEvent> logs = new ListAppender<>();

    @BeforeEach
    void fixture() {
        w = world();
        sam = account("Sam", "Scorer");
        samAuth = new TestingAuthenticationToken(sam.getKeycloakUserId(), null);
        logs.start();
        LOGGERS.forEach(name -> ((Logger) LoggerFactory.getLogger(name)).addAppender(logs));
    }

    @AfterEach
    void detach() {
        LOGGERS.forEach(name -> ((Logger) LoggerFactory.getLogger(name)).detachAppender(logs));
        logs.stop();
    }

    private ScorerAssignment scorerOf(Match m) {
        return scorerRepository.save(ScorerAssignment.builder().clubId(w.club().getId()).matchId(m.getId()).personId(sam.getId()).build());
    }

    // ------------------------------------------------------------------ the golden shapes

    private static List<String> components(Class<?> record) {
        return java.util.Arrays.stream(record.getRecordComponents()).map(c -> c.getName()).toList();
    }

    @Test
    void theResponseRecordsHaveExactlyTheDocumentedComponents() {
        assertThat(components(ScorerMatchDto.class)).containsExactly(
                "matchId", "date", "time", "phase", "status", "venue", "playingAreaName", "playingAreaLatitude", "playingAreaLongitude",
                "playingAreaAccessLatitude", "playingAreaAccessLongitude", "playingAreaAccessNote", "league", "season", "sides",
                "playingConditions", "scoringUrl", "streamingUrl", "accessEndsAt");
        assertThat(components(ScorerSideDto.class)).containsExactly("teamName", "logoUrl", "home", "announced", "lineupOnRecord", "lineup");
        assertThat(components(ScorerPlayerDto.class)).containsExactly(
                "position", "name", "shirtNumber", "captain", "wicketkeeper", "twelfthMan");
        assertThat(components(ScorerMatchSummaryDto.class)).containsExactly(
                "matchId", "date", "time", "phase", "home", "away", "leagueName", "venue", "accessEndsAt");
        assertThat(components(ScorerStripDto.class)).containsExactly("name", "activeUntil");
    }

    @Test
    void noComponentOfAnyScorerRecordNamesAContactPlanNotesOrPersonField() {
        List<String> forbidden = List.of("phone", "email", "contact", "birth", "dob", "address", "medical", "personid", "parent",
                "guardian", "plan", "notes", "photo", "profile");
        for (Class<?> record : List.of(ScorerMatchDto.class, ScorerSideDto.class, ScorerPlayerDto.class, ScorerMatchSummaryDto.class,
                ScorerStripDto.class, com.cricketlegend.dto.ScorerAssignmentDto.class, com.cricketlegend.dto.AddScorerResultDto.class)) {
            for (String name : components(record)) {
                assertThat(forbidden).as("%s.%s", record.getSimpleName(), name).noneMatch(name.toLowerCase(Locale.ROOT)::contains);
            }
        }
    }

    // ------------------------------------------------------------------ sides (rules 5, 14, 15)

    @Test
    void shirtNumbersFollowTheSeasonSquadThenTheStandingNumberAndAreNullWithNeither() {
        // the match squad number (first in the precedence) is the shared loader's, proved in TeamManagerMatchServiceIntegrationTest
        PlayerProfile seasonNumber = adult(w, "Sol", "Season", null, 91);
        PlayerProfile standingNumber = adult(w, "Stan", "Standing", null, 92);
        PlayerProfile none = adult(w, "Nan", "None", null, null);
        squad(w, w.team(), seasonNumber, standingNumber, none);
        TeamSquadMember member = teamSquadRepository.findByTeamIdAndSeasonId(w.team().getId(), w.season().getId()).stream()
                .filter(x -> x.getPlayerProfileId().equals(seasonNumber.getId())).findFirst().orElseThrow();
        member.setJerseyNumber(55);
        teamSquadRepository.save(member);
        Match m = match(w, hoursFromNow(24));
        side(m, w.team(), true, true, seasonNumber, standingNumber, none);
        scorerOf(m);

        List<ScorerPlayerDto> lineup = service.match(samAuth, m.getId()).sides().get(0).lineup();

        assertThat(lineup).extracting(ScorerPlayerDto::name).containsExactly("Sol Season", "Stan Standing", "Nan None");
        assertThat(lineup).extracting(ScorerPlayerDto::shirtNumber).containsExactly(55, 92, null);
    }

    @Test
    void anUnannouncedSideCarriesNoPlayersEvenThoughPlayersAreSavedAndLineupOnRecordStaysTrue() {
        PlayerProfile ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        squad(w, w.team(), ann);
        Match m = match(w, hoursFromNow(24));
        MatchSide saved = side(m, w.team(), false, true, ann);
        saved.setCaptainPlayerId(ann.getId());
        sideRepository.save(saved);
        scorerOf(m);

        ScorerSideDto own = service.match(samAuth, m.getId()).sides().get(0);

        assertThat(own.announced()).isFalse();
        assertThat(own.lineupOnRecord()).isTrue();
        assertThat(own.lineup()).isEmpty();
    }

    @Test
    void theOwnSideIsFirstAndAFreeTextOppositionHasNoLineupOnRecord() {
        Match m = match(w, hoursFromNow(24));
        scorerOf(m);

        List<ScorerSideDto> sides = service.match(samAuth, m.getId()).sides();

        assertThat(sides).extracting(ScorerSideDto::teamName).containsExactly("1st XI", "Occasionals");
        assertThat(sides).extracting(ScorerSideDto::lineupOnRecord).containsExactly(true, false);
        assertThat(sides).extracting(ScorerSideDto::home).containsExactly(true, false);
        assertThat(sides.get(1).announced()).isFalse();
        assertThat(sides.get(1).lineup()).isEmpty();
    }

    @Test
    void anOppositionTeamOfAnotherClubHasNoLineupOnRecordEvenWhenItHasASavedSide() {
        World elsewhere = world();
        PlayerProfile theirs = adult(elsewhere, "Zed", "Theirs", "0869999999", 99);
        squad(elsewhere, elsewhere.team(), theirs);
        Match m = matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamId(elsewhere.team().getId()).seasonId(w.season().getId()).matchDate(hoursFromNow(24)).venue("V").active(true).build());
        side(m, elsewhere.team(), true, true, theirs); // another club's saved side is never read
        scorerOf(m);

        ScorerSideDto away = service.match(samAuth, m.getId()).sides().get(1);

        assertThat(away.lineupOnRecord()).isFalse();
        assertThat(away.announced()).isFalse();
        assertThat(away.lineup()).isEmpty();
    }

    @Test
    void theListRowCarriesTheTeamsTheStartAndTheEndOfAccessAndNoPlayers() {
        Match m = match(w, hoursFromNow(24));
        scorerOf(m);

        List<ScorerMatchSummaryDto> rows = service.matches(samAuth);

        assertThat(rows).singleElement().satisfies(r -> {
            assertThat(r.matchId()).isEqualTo(m.getId());
            assertThat(r.home().name()).isEqualTo("1st XI");
            assertThat(r.away().name()).isEqualTo("Occasionals");
            assertThat(r.venue()).isEqualTo("The Oval");
            assertThat(r.accessEndsAt()).isEqualTo(m.getMatchDate().plusSeconds(24L * 3600));
        });
    }

    // ------------------------------------------------------------------ access at the service seam

    @Test
    void theServiceRefusesAnotherMatchAfterTheWindowAndAnUnrelatedPerson() {
        Match mine = match(w, hoursFromNow(24));
        Match other = match(w, hoursFromNow(30));
        Match old = match(w, hoursFromNow(-40));
        scorerOf(mine);
        scorerOf(old);
        TestingAuthenticationToken stranger = new TestingAuthenticationToken(account("Sue", "Stranger").getKeycloakUserId(), null);

        assertThat(service.match(samAuth, mine.getId()).matchId()).isEqualTo(mine.getId());
        assertThatThrownBy(() -> service.match(samAuth, other.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.match(samAuth, old.getId())).isInstanceOf(ScorerAccessEndedException.class);
        assertThatThrownBy(() -> service.match(stranger, mine.getId())).isInstanceOf(NotFoundException.class);
        assertThat(service.matches(stranger)).isEmpty();
        assertThat(service.matches(samAuth)).extracting(ScorerMatchSummaryDto::matchId).containsExactly(mine.getId());
    }

    // ------------------------------------------------------------------ links at the service seam

    @Test
    void aBadSecondLinkLeavesTheFirstLinkUnsetAndBothValidLinksAreSetTogether() {
        Match m = match(w, hoursFromNow(24));
        scorerOf(m);

        assertThatThrownBy(() -> service.updateLinks(samAuth, m.getId(), new UpdateScorerLinksRequest("https://ok.example.com/a", "http://bad.example.com")))
                .isInstanceOf(ValidationException.class);
        assertThat(matchRepository.findById(m.getId()).orElseThrow().getScoringUrl()).isNull();

        ScorerMatchDto dto = service.updateLinks(samAuth, m.getId(), new UpdateScorerLinksRequest(" https://ok.example.com/a ", "https://ok.example.com/s"));
        assertThat(dto.scoringUrl()).isEqualTo("https://ok.example.com/a");
        assertThat(dto.streamingUrl()).isEqualTo("https://ok.example.com/s");
    }

    @Test
    void aStoredNonHttpsLinkIsNeverSentToTheScorer() {
        Match m = match(w, hoursFromNow(24));
        m.setScoringUrl("javascript:alert(1)");
        m.setStreamingUrl("https://ok.example.com/s");
        matchRepository.save(m);
        scorerOf(m);

        ScorerMatchDto dto = service.match(samAuth, m.getId());

        assertThat(dto.scoringUrl()).isNull();
        assertThat(dto.streamingUrl()).isEqualTo("https://ok.example.com/s");
    }

    // ------------------------------------------------------------------ rule 12: the audit lines

    private List<String> messages() {
        return logs.list.stream().filter(e -> e.getLevel() == Level.INFO).map(ILoggingEvent::getFormattedMessage).toList();
    }

    @Test
    void assigningRemovingListingReadingAndSavingLinksEachWriteOneInfoLineWithIdsAndCountsOnly() {
        PlayerProfile ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        squad(w, w.team(), ann);
        Match m = match(w, hoursFromNow(24));
        side(m, w.team(), true, true, ann);
        Person manager = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        TestingAuthenticationToken managerAuth = new TestingAuthenticationToken(manager.getKeycloakUserId(), null);

        UUID id = assignmentService.add(managerAuth, w.club().getId(), m.getId(),
                new AddScorerRequest(sam.getEmail(), "Sam", "Scorer")).assignment().id();
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Scorer assigned:").contains(id.toString()).contains(m.getId().toString());

        logs.list.clear();
        service.match(samAuth, m.getId());
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Scorer match read:").contains(id.toString()).contains(m.getId().toString());

        logs.list.clear();
        service.matches(samAuth);
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Scorer matches read:").contains("matches=1");

        logs.list.clear();
        service.updateLinks(samAuth, m.getId(), new UpdateScorerLinksRequest("https://scoring.example.com/m", null));
        assertThat(messages().stream().filter(s -> s.startsWith("Scorer links updated:"))).hasSize(1);
        assertThat(messages().stream().filter(s -> s.startsWith("Scorer match read:"))).hasSize(1); // the re-read it returns
        assertThat(String.join(" ", messages())).doesNotContain("scoring.example.com");

        logs.list.clear();
        assignmentService.remove(managerAuth, w.club().getId(), id);
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Scorer removed:").contains(id.toString());
        entityManager.flush(); // the delete goes first, so the re-assignment below does not meet the unique constraint

        // the whole run: no line holds a name, a shirt number's player, a phone number, an email or a link
        logs.list.clear();
        scorerOf(m);
        service.match(samAuth, m.getId());
        String all = String.join(" ", logs.list.stream().map(ILoggingEvent::getFormattedMessage).toList());
        for (String secret : List.of("Ann", "Alpha", "0821111111", "Sam ", "Sam Scorer", "@example.com", "Occasionals", "The Oval")) {
            assertThat(all).doesNotContain(secret);
        }
    }

    @Test
    void aMatchReadLogsCountsOfSidesAndPlayersNotTheirNames() {
        PlayerProfile ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        PlayerProfile bob = adult(w, "Bob", "Beta", null, 8);
        squad(w, w.team(), ann, bob);
        Match m = match(w, hoursFromNow(24));
        side(m, w.team(), true, true, ann, bob);
        scorerOf(m);

        service.match(samAuth, m.getId());

        assertThat(messages()).singleElement().satisfies(line -> assertThat(line).contains("sides=2").contains("players=2"));
    }
}
