package com.cricketlegend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.controller.AbstractTeamManagerIntegrationTest;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueAffiliation;
import com.cricketlegend.domain.LeaguePlayingConditions;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.LeagueSource;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSquadMember;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.dto.AddTeamManagerRequest;
import com.cricketlegend.dto.TeamManagerMatchDto;
import com.cricketlegend.dto.TeamManagerMatchSummaryDto;
import com.cricketlegend.dto.TeamManagerPlayerDto;
import com.cricketlegend.dto.TeamManagerSquadDto;
import com.cricketlegend.dto.UpdateTeamManagerLinksRequest;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.TeamManagerAccessEndedException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeaguePlayingConditionsRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchSquadMemberRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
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
 * docs/specs/164 rules 5 to 8, 14 and 19 at the service level, against real Postgres: the playing conditions carried by the
 * match read (league and season, a league with none, a friendly), the shirt number precedence, the list order, the standing
 * squad, the links rule 20 at the service seam (blank clears, https only, ended 403, not assigned 404) and the audit log lines
 * (one INFO line per assign, remove, match read, squad read and links change, with ids only). The HTTP shape and the
 * privacy of the payload are in {@code MeTeamManagerIntegrationTest}; the rules of assigning in
 * {@code TeamManagerAssignmentServiceImplTest}. {@code TeamManagerMatchServiceImpl} is package-private and its many
 * collaborators are real here, so this is an integration test against its interface.
 */
@SpringBootTest
@org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class TeamManagerMatchServiceIntegrationTest extends AbstractTeamManagerIntegrationTest {

    @MockitoBean private KeycloakProvisioningService keycloak;
    @Autowired private TeamManagerMatchService service;
    @Autowired private TeamManagerAssignmentService assignmentService;
    @Autowired private LeagueRepository leagueRepository;
    @Autowired private LeagueSeasonRepository leagueSeasonRepository;
    @Autowired private LeagueAffiliationRepository affiliationRepository;
    @Autowired private LeaguePlayingConditionsRepository conditionsRepository;
    @Autowired private MatchSquadMemberRepository matchSquadRepository;
    @Autowired private TeamSquadMemberRepository teamSquadRepository;

    private World w;
    private Person stand;
    private Person standing;
    private TestingAuthenticationToken standAuth;
    private TestingAuthenticationToken standingAuth;
    private final ListAppender<ILoggingEvent> logs = new ListAppender<>();

    @BeforeEach
    void fixture() {
        w = world();
        stand = account("Sam", "Stand");
        standing = account("Sol", "Standing");
        standAuth = new TestingAuthenticationToken(stand.getKeycloakUserId(), null);
        standingAuth = new TestingAuthenticationToken(standing.getKeycloakUserId(), null);
        logs.start();
        for (String name : List.of("com.cricketlegend.service.impl.TeamManagerMatchServiceImpl",
                "com.cricketlegend.service.impl.TeamManagerAssignmentServiceImpl")) {
            ((Logger) LoggerFactory.getLogger(name)).addAppender(logs);
        }
    }

    @AfterEach
    void detach() {
        for (String name : List.of("com.cricketlegend.service.impl.TeamManagerMatchServiceImpl",
                "com.cricketlegend.service.impl.TeamManagerAssignmentServiceImpl")) {
            ((Logger) LoggerFactory.getLogger(name)).detachAppender(logs);
        }
        logs.stop();
    }

    private League league(String name) {
        return leagueRepository.save(League.builder().clubId(w.club().getId()).name(name).source(LeagueSource.INTERNAL)
                .maxPlayingXiSize(11).active(true).build());
    }

    private Match leagueMatch(League league, Instant when) {
        return matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId()).awayTeamName("Occasionals")
                .seasonId(w.season().getId()).leagueId(league.getId()).matchDate(when).venue("The Oval").active(true).build());
    }

    private LeaguePlayingConditions conditions(League league) {
        return conditionsRepository.save(LeaguePlayingConditions.builder().leagueId(league.getId()).seasonId(w.season().getId())
                .documentUrl("https://files.example.com/pc.pdf").uploadedAt(Instant.parse("2031-02-01T10:00:00Z"))
                .uploadedBy(UUID.randomUUID()).maxOversPerInnings(40).maxBallsPerOver(8).freeHitOnNoBall(false)
                .powerplayOvers(10).maxOversPerBowler(8).fieldingRestrictionsNotes("Five outside the circle").allowSubstitutions(true)
                .pointsForWin(4).pointsForLoss(0).pointsForDraw(2).pointsForNoResult(1).pointsForForfeitWin(4)
                .bonusPointsEnabled(true).bonusBattingOversThreshold(30).bonusBowlingRestrictionPercentage(50)
                .additionalNotes("Bring your own balls").build());
    }

    // ------------------------------------------------------------------ rule 19: playing conditions on the match read

    @Test
    void theMatchCarriesTheConditionsOfItsLeagueAndSeasonWithBallsPerOverFreeHitAndThePdfLink() {
        League premier = league("Premier League");
        conditions(premier);
        Match m = leagueMatch(premier, hoursFromNow(24));
        assignMatch(w, stand, m);

        TeamManagerMatchDto dto = service.match(standAuth, m.getId());

        assertThat(dto.playingConditions().leagueName()).isEqualTo("Premier League");
        assertThat(dto.playingConditions().seasonLabel()).isEqualTo(w.season().getLabel());
        assertThat(dto.playingConditions().uploadedAt()).isEqualTo(Instant.parse("2031-02-01T10:00:00Z"));
        assertThat(dto.playingConditions().conditions().documentUrl()).isEqualTo("https://files.example.com/pc.pdf");
        assertThat(dto.playingConditions().conditions().maxBallsPerOver()).isEqualTo(8);
        assertThat(dto.playingConditions().conditions().freeHitOnNoBall()).isFalse();
        assertThat(dto.playingConditions().conditions().maxOversPerInnings()).isEqualTo(40);
        assertThat(dto.playingConditions().conditions().powerplayOvers()).isEqualTo(10);
        assertThat(dto.playingConditions().conditions().bonusPointsEnabled()).isTrue();
        assertThat(dto.league().name()).isEqualTo("Premier League");
        assertThat(dto.season().name()).isEqualTo(w.season().getLabel());
    }

    @Test
    void aLeagueWithNoConditionsNamesTheLeagueAndCarriesNullConditions() {
        League bare = league("Bare League");
        Match m = leagueMatch(bare, hoursFromNow(24));
        assignMatch(w, stand, m);

        TeamManagerMatchDto dto = service.match(standAuth, m.getId());

        assertThat(dto.playingConditions()).isNotNull();
        assertThat(dto.playingConditions().leagueName()).isEqualTo("Bare League");
        assertThat(dto.playingConditions().conditions()).isNull();
        assertThat(dto.playingConditions().uploadedAt()).isNull();
    }

    @Test
    void aFriendlyHasNoLeagueAndNoConditionsButStillNamesTheSeason() {
        Match friendly = match(w, hoursFromNow(24));
        assignMatch(w, stand, friendly);

        TeamManagerMatchDto dto = service.match(standAuth, friendly.getId());

        assertThat(dto.league()).isNull();
        assertThat(dto.playingConditions().leagueName()).isNull();
        assertThat(dto.playingConditions().conditions()).isNull();
        assertThat(dto.playingConditions().seasonLabel()).isEqualTo(w.season().getLabel());
    }

    @Test
    void anEndedMatchRefusesTheWholeReadSoNoConditionsAreSentAfterTheWindow() {
        League premier = league("Premier League");
        conditions(premier);
        Match old = leagueMatch(premier, hoursFromNow(-30));
        assignMatch(w, stand, old);

        assertThatThrownBy(() -> service.match(standAuth, old.getId())).isInstanceOf(TeamManagerAccessEndedException.class);
    }

    @Test
    void theSquadCarriesOneConditionsCardPerLeagueOfTheTeamThatSeasonSortedByName() {
        League zed = league("Zed League");
        League alpha = league("alpha Cup");
        conditions(zed);
        for (League l : List.of(zed, alpha)) {
            affiliationRepository.save(LeagueAffiliation.builder().leagueId(l.getId()).teamId(w.team().getId()).seasonId(w.season().getId()).build());
        }
        assignSeason(w, standing);

        TeamManagerSquadDto squad = service.squad(standingAuth, w.team().getId());

        assertThat(squad.playingConditions()).extracting(c -> c.leagueName()).containsExactly("alpha Cup", "Zed League");
        assertThat(squad.playingConditions().get(0).conditions()).isNull();
        assertThat(squad.playingConditions().get(1).conditions().maxBallsPerOver()).isEqualTo(8);
    }

    // ------------------------------------------------------------------ rule 6: standing squad

    @Test
    void aLeagueAssignmentReadsTheSquadOfItsLeagueSeasonAndExcludesInactivePlayers() {
        League premier = league("Premier League");
        LeagueSeason ls = leagueSeasonRepository.save(LeagueSeason.builder().leagueId(premier.getId()).seasonId(w.season().getId())
                .startDate(LocalDate.now().minusDays(10)).endDate(LocalDate.now().plusDays(50)).build());
        PlayerProfile ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        PlayerProfile gone = adult(w, "Gus", "Gone", "0822222222", 8);
        gone.setActive(false);
        playerProfileRepository.save(gone);
        squad(w, w.team(), ann, gone);
        assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(standing.getId())
                .teamId(w.team().getId()).kind(TeamManagerKind.LEAGUE).leagueSeasonId(ls.getId()).build());

        TeamManagerSquadDto squad = service.squad(standingAuth, w.team().getId());

        assertThat(squad.kind()).isEqualTo(TeamManagerKind.LEAGUE);
        assertThat(squad.players()).extracting(TeamManagerPlayerDto::lastName).containsExactly("Alpha");
        assertThat(squad.season().name()).isEqualTo(w.season().getLabel());
    }

    @Test
    void theSquadIsRefusedForAnOnTheDayOnlyPersonAndAnUnrelatedOneAndTheOnTheDayOnlyDoesNotLeakWhichTeam() {
        assignMatch(w, stand, match(w, hoursFromNow(24)));
        Person stranger = account("Sue", "Stranger");
        TestingAuthenticationToken strangerAuth = new TestingAuthenticationToken(stranger.getKeycloakUserId(), null);

        assertThatThrownBy(() -> service.squad(standAuth, w.team().getId()))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        assertThatThrownBy(() -> service.squad(standAuth, w.opposition().getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.squad(strangerAuth, w.team().getId())).isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ rule 5: shirt numbers

    @Test
    void theShirtIsTheMatchSquadNumberThenTheSeasonSquadNumberThenTheProfilesStandingNumber() {
        PlayerProfile a = adult(w, "Ann", "Alpha", "0821111111", 1); // profile 1
        PlayerProfile b = adult(w, "Bob", "Beta", "0822222222", 2); // profile 2, season 22
        PlayerProfile c = adult(w, "Cal", "Gamma", "0823333333", 3); // profile 3, season 33, match 333
        PlayerProfile d = adult(w, "Dee", "Delta", "0824444444", null); // none
        squad(w, w.team(), a, b, c, d);
        for (var pair : List.of(java.util.Map.entry(b, 22), java.util.Map.entry(c, 33))) {
            TeamSquadMember member = teamSquadRepository.findByTeamIdAndSeasonId(w.team().getId(), w.season().getId()).stream()
                    .filter(x -> x.getPlayerProfileId().equals(pair.getKey().getId())).findFirst().orElseThrow();
            member.setJerseyNumber(pair.getValue());
            teamSquadRepository.save(member);
        }
        Match m = match(w, hoursFromNow(24));
        side(m, w.team(), true, true, a, b, c, d);
        GroupRound round = groupRound(w.club(), w.section());
        matchSquadRepository.save(MatchSquadMember.builder().matchId(m.getId()).teamId(w.team().getId())
                .sectionAvailabilityWindowId(round.window().getId()).playerProfileId(c.getId()).jerseyNumber(333).build());
        assignMatch(w, stand, m);

        List<Integer> shirts = service.match(standAuth, m.getId()).lineup().stream().map(TeamManagerPlayerDto::shirtNumber).toList();

        assertThat(shirts).containsExactly(1, 22, 333, null);
    }

    // ------------------------------------------------------------------ the list

    @Test
    void theListHoldsUpcomingMatchesSoonestFirstThenRecentOnesLatestFirstAndNothingCancelledOrOutsideTheWindow() {
        Match soon = match(w, hoursFromNow(10));
        Match later = match(w, hoursFromNow(100));
        Match recent = match(w, hoursFromNow(-20)); // started, past the 8 hour live window, inside the 24 hour access window
        Match recentOlder = match(w, hoursFromNow(-23));
        Match outside = match(w, hoursFromNow(-40)); // beyond the club's hours
        Match cancelled = cancelled(w, hoursFromNow(20));
        assignSeason(w, standing);

        List<TeamManagerMatchSummaryDto> rows = service.matches(standingAuth);

        assertThat(rows).extracting(TeamManagerMatchSummaryDto::matchId)
                .containsExactly(soon.getId(), later.getId(), recent.getId(), recentOlder.getId())
                .doesNotContain(outside.getId(), cancelled.getId());
        assertThat(rows.get(0).phase()).isEqualTo(MatchPhase.UPCOMING);
        assertThat(rows.get(2).phase()).isEqualTo(MatchPhase.RECENT);
    }

    @Test
    void aMatchWithBothAnOnTheDayAndASeasonAssignmentIsListedOnceWithTheOpenEndedOne() {
        Match m = match(w, hoursFromNow(10));
        assignMatch(w, standing, m);
        assignSeason(w, standing);

        List<TeamManagerMatchSummaryDto> rows = service.matches(standingAuth);

        assertThat(rows).filteredOn(r -> r.matchId().equals(m.getId())).hasSize(1)
                .allSatisfy(r -> {
                    assertThat(r.kind()).isEqualTo(TeamManagerKind.SEASON); // open-ended wins over a window that ends
                    assertThat(r.accessEndsAt()).isNotNull().isAfter(Instant.now()); // the season ends in 60 days
                });
    }

    @Test
    void aPersonWithNoAssignmentGetsAnEmptyListAndNoQueryErrors() {
        assertThat(service.matches(standAuth)).isEmpty();
        assertThat(service.matches(null)).isEmpty();
    }

    // ------------------------------------------------------------------ rule 20: links at the service seam

    @Test
    void theLinksAreSetBlankClearsAndANonHttpsLinkIsAValidationError() {
        Match m = match(w, hoursFromNow(10));
        assignMatch(w, stand, m);

        TeamManagerMatchDto saved = service.updateLinks(standAuth, m.getId(),
                new UpdateTeamManagerLinksRequest(" https://scoring.example.com/m ", "https://stream.example.com/s"));
        assertThat(saved.scoringUrl()).isEqualTo("https://scoring.example.com/m");
        assertThat(saved.streamingUrl()).isEqualTo("https://stream.example.com/s");

        assertThatThrownBy(() -> service.updateLinks(standAuth, m.getId(),
                new UpdateTeamManagerLinksRequest("http://scoring.example.com/m", "https://stream.example.com/s")))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.updateLinks(standAuth, m.getId(),
                new UpdateTeamManagerLinksRequest("https://scoring.example.com/m", "javascript:alert(1)")))
                .isInstanceOf(ValidationException.class);

        TeamManagerMatchDto cleared = service.updateLinks(standAuth, m.getId(), new UpdateTeamManagerLinksRequest("", null));
        assertThat(cleared.scoringUrl()).isNull();
        assertThat(cleared.streamingUrl()).isNull();
    }

    @Test
    void aStoredNonHttpsLinkIsNeverSentOnReadEvenIfOneGotIntoTheDatabase() {
        Match m = match(w, hoursFromNow(10));
        m.setScoringUrl("javascript:alert(1)");
        m.setStreamingUrl("http://stream.example.com/s");
        matchRepository.save(m);
        assignMatch(w, stand, m);

        TeamManagerMatchDto dto = service.match(standAuth, m.getId());

        assertThat(dto.scoringUrl()).isNull();
        assertThat(dto.streamingUrl()).isNull();
    }

    @Test
    void theLinksServiceIsRefusedAfterTheWindowAndWhenNotAssigned() {
        Match old = match(w, hoursFromNow(-30));
        Match other = match(w, hoursFromNow(10));
        assignMatch(w, stand, old);
        UpdateTeamManagerLinksRequest request = new UpdateTeamManagerLinksRequest("https://scoring.example.com/m", null);

        assertThatThrownBy(() -> service.updateLinks(standAuth, old.getId(), request)).isInstanceOf(TeamManagerAccessEndedException.class);
        assertThatThrownBy(() -> service.updateLinks(standAuth, other.getId(), request)).isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ rule 14: the audit lines

    private List<String> messages() {
        return logs.list.stream().filter(e -> e.getLevel() == Level.INFO).map(ILoggingEvent::getFormattedMessage).toList();
    }

    @Test
    void assigningRemovingReadingAndSavingLinksEachWriteOneInfoLineWithIdsOnlyAndNeverANameNumberOrEmail() {
        PlayerProfile ann = adult(w, "Ann", "Alpha", "0821111111", 7);
        squad(w, w.team(), ann);
        Match m = match(w, hoursFromNow(24));
        side(m, w.team(), true, true, ann);
        Person manager = withRole(COORDINATOR_ROLE, ScopeType.CLUB, w.club().getId());
        TestingAuthenticationToken managerAuth = new TestingAuthenticationToken(manager.getKeycloakUserId(), null);
        Person target = account("Tess", "Target");

        UUID id = assignmentService.add(managerAuth, w.club().getId(), w.team().getId(), new AddTeamManagerRequest(
                target.getEmail(), "Tess", "Target", TeamManagerKind.MATCH, null, null, m.getId(), List.of("Secret note"))).assignment().id();
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Team manager assigned:").contains(id.toString());

        logs.list.clear();
        TestingAuthenticationToken targetAuth = new TestingAuthenticationToken(target.getKeycloakUserId(), null);
        service.match(targetAuth, m.getId());
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Team manager match read:").contains(id.toString()).contains(m.getId().toString());

        logs.list.clear();
        service.updateLinks(targetAuth, m.getId(), new UpdateTeamManagerLinksRequest("https://scoring.example.com/m", null));
        assertThat(messages().stream().filter(s -> s.startsWith("Team manager links updated:"))).hasSize(1);
        assertThat(messages().stream().filter(s -> s.startsWith("Team manager match read:"))).hasSize(1); // the re-read it returns
        assertThat(String.join(" ", messages())).doesNotContain("scoring.example.com");

        logs.list.clear();
        assignSeason(w, standing);
        service.squad(standingAuth, w.team().getId());
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Team manager squad read:");

        logs.list.clear();
        assignmentService.remove(managerAuth, w.club().getId(), id);
        assertThat(messages()).hasSize(1);
        assertThat(messages().get(0)).startsWith("Team manager removed:").contains(id.toString());

        // the whole run: nothing in any line is a name, a phone number, an email or a note
        logs.list.clear();
        service.match(new TestingAuthenticationToken(stand.getKeycloakUserId(), null), assignMatchAndReturnId(m));
        String all = String.join(" ", messages());
        for (String secret : List.of("Ann", "Alpha", "0821111111", "Tess", "Target", "@example.com", "Secret note")) {
            assertThat(all).doesNotContain(secret);
        }
    }

    private UUID assignMatchAndReturnId(Match m) {
        assignMatch(w, stand, m);
        return m.getId();
    }
}
