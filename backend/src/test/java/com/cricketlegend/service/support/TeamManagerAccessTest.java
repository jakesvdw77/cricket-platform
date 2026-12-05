package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.TeamManagerAccessEndedException;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/**
 * docs/specs/164 rules 3 to 6: the only authorisation of the person-side routes. Against mocked repositories; the clock is
 * the real one, so every date here is far enough from now to be unambiguous.
 */
class TeamManagerAccessTest {

    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final TeamManagerAssignmentRepository assignmentRepository = mock(TeamManagerAssignmentRepository.class);
    private final MatchRepository matchRepository = mock(MatchRepository.class);
    private final SeasonRepository seasonRepository = mock(SeasonRepository.class);
    private final LeagueSeasonRepository leagueSeasonRepository = mock(LeagueSeasonRepository.class);
    private final ClubProfileRepository clubProfileRepository = mock(ClubProfileRepository.class);
    private final TeamManagerAccess access = new TeamManagerAccess(
            personRepository, assignmentRepository, matchRepository, seasonRepository, leagueSeasonRepository, clubProfileRepository);

    private final UUID clubId = UUID.randomUUID();
    private final UUID teamId = UUID.randomUUID();
    private final UUID otherTeamId = UUID.randomUUID();
    private final UUID seasonId = UUID.randomUUID();
    private final UUID leagueId = UUID.randomUUID();
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);
    private Person person;
    private final List<TeamManagerAssignment> held = new ArrayList<>();
    private final Map<UUID, Match> matches = new java.util.HashMap<>();

    @BeforeEach
    void setUp() {
        person = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("Parent").status(PersonStatus.ACTIVE).build();
        lenient().when(personRepository.findByKeycloakUserId("kc-caller")).thenReturn(Optional.of(person));
        lenient().when(assignmentRepository.findByPersonId(any(UUID.class))).thenAnswer(i -> List.copyOf(held));
        lenient().when(clubProfileRepository.findById(clubId)).thenReturn(Optional.of(ClubProfile.builder().build()));
        lenient().when(matchRepository.findAllById(any())).thenAnswer(i -> {
            List<Match> found = new ArrayList<>();
            for (UUID id : i.<Iterable<UUID>>getArgument(0)) {
                if (matches.containsKey(id)) {
                    found.add(matches.get(id));
                }
            }
            return found;
        });
        lenient().when(seasonRepository.findAllById(any())).thenReturn(List.of());
        lenient().when(leagueSeasonRepository.findAllById(any())).thenReturn(List.of());
    }

    private Match match(Instant start, boolean active) {
        Match m = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(teamId).awayTeamName("Occasionals")
                .seasonId(seasonId).leagueId(leagueId).matchDate(start).active(active).build();
        lenient().when(matchRepository.findById(m.getId())).thenReturn(Optional.of(m));
        matches.put(m.getId(), m);
        return m;
    }

    private TeamManagerAssignment onTheDay(Match m) {
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.MATCH).matchId(m.getId()).build();
        held.add(a);
        return a;
    }

    private TeamManagerAssignment season(LocalDate endDate) {
        Season s = Season.builder().id(seasonId).clubId(clubId).label("2031").endDate(endDate).build();
        lenient().when(seasonRepository.findAllById(any())).thenReturn(List.of(s));
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.SEASON).seasonId(seasonId).build();
        held.add(a);
        return a;
    }

    private static Instant ahead(Duration d) {
        return Instant.now().plus(d);
    }

    // ---- requireForMatch

    @Test
    void anActiveOnTheDayAssignmentOpensItsMatchWithTheEndOfAccess() {
        Match m = match(ahead(Duration.ofDays(2)), true);
        onTheDay(m);

        TeamManagerAccess.Held result = access.requireForMatch(caller, m.getId());

        assertThat(result.active()).isTrue();
        assertThat(result.activeUntil()).isEqualTo(m.getMatchDate().plus(Duration.ofHours(24)));
    }

    @Test
    void aMatchTheCallerIsNotAssignedToIs404NotAnAccessRefusal() {
        Match mine = match(ahead(Duration.ofDays(2)), true);
        Match other = match(ahead(Duration.ofDays(3)), true);
        onTheDay(mine);

        assertThatThrownBy(() -> access.requireForMatch(caller, other.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anUnknownMatchAndALoginWithNoPersonAre404() {
        assertThatThrownBy(() -> access.requireForMatch(caller, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
        TestingAuthenticationToken stranger = new TestingAuthenticationToken("no-such-login", null);
        lenient().when(personRepository.findByKeycloakUserId("no-such-login")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> access.requireForMatch(stranger, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anEndedWindowIs403WithTheAccessEndedException() {
        Match m = match(Instant.now().minus(Duration.ofHours(25)), true);
        onTheDay(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(TeamManagerAccessEndedException.class);
    }

    @Test
    void aCancelledMatchEndsAccessAtOnce() {
        Match m = match(ahead(Duration.ofDays(2)), false);
        onTheDay(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(TeamManagerAccessEndedException.class);
    }

    @Test
    void theClubHoursChangeTheWindowOnTheNextRequest() {
        Match m = match(Instant.now().minus(Duration.ofHours(30)), true);
        onTheDay(m);
        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(TeamManagerAccessEndedException.class);

        lenient().when(clubProfileRepository.findById(clubId))
                .thenReturn(Optional.of(ClubProfile.builder().teamManagerAccessHours(48).build()));

        assertThat(access.requireForMatch(caller, m.getId()).active()).isTrue();
    }

    @Test
    void aSuspendedPersonIsRefusedWith403() {
        person.setStatus(PersonStatus.SUSPENDED);
        Match m = match(ahead(Duration.ofDays(2)), true);
        onTheDay(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> access.activeAssignments(caller)).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aStandingSeasonAssignmentCoversEveryMatchOfItsTeamInThatSeason() {
        season(LocalDate.now().plusYears(1));
        Match m = match(ahead(Duration.ofDays(2)), true);

        assertThat(access.requireForMatch(caller, m.getId()).assignment().getKind()).isEqualTo(TeamManagerKind.SEASON);
    }

    @Test
    void aStandingAssignmentDoesNotCoverAMatchOfAnotherSeasonOrWhereItsTeamDoesNotPlay() {
        season(LocalDate.now().plusYears(1));
        Match otherSeason = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(teamId).awayTeamName("X")
                .seasonId(UUID.randomUUID()).matchDate(ahead(Duration.ofDays(2))).active(true).build();
        Match otherTeam = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(otherTeamId).awayTeamName("X")
                .seasonId(seasonId).matchDate(ahead(Duration.ofDays(2))).active(true).build();
        lenient().when(matchRepository.findById(otherSeason.getId())).thenReturn(Optional.of(otherSeason));
        lenient().when(matchRepository.findById(otherTeam.getId())).thenReturn(Optional.of(otherTeam));

        assertThatThrownBy(() -> access.requireForMatch(caller, otherSeason.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> access.requireForMatch(caller, otherTeam.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aLeagueAssignmentCoversOnlyMatchesOfThatLeagueAndSeason() {
        UUID leagueSeasonId = UUID.randomUUID();
        LeagueSeason ls = LeagueSeason.builder().id(leagueSeasonId).leagueId(leagueId).seasonId(seasonId)
                .endDate(LocalDate.now().plusYears(1)).build();
        lenient().when(leagueSeasonRepository.findById(leagueSeasonId)).thenReturn(Optional.of(ls));
        lenient().when(leagueSeasonRepository.findAllById(any())).thenReturn(List.of(ls));
        held.add(TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.LEAGUE).leagueSeasonId(leagueSeasonId).build());
        Match inLeague = match(ahead(Duration.ofDays(2)), true);
        Match friendly = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(teamId).awayTeamName("X")
                .seasonId(seasonId).leagueId(null).matchDate(ahead(Duration.ofDays(2))).active(true).build();
        lenient().when(matchRepository.findById(friendly.getId())).thenReturn(Optional.of(friendly));

        assertThat(access.requireForMatch(caller, inLeague.getId()).active()).isTrue();
        assertThatThrownBy(() -> access.requireForMatch(caller, friendly.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anAssignmentOfAnotherClubNeverCoversAMatch() {
        Match m = match(ahead(Duration.ofDays(2)), true);
        TeamManagerAssignment a = onTheDay(m);
        a.setClubId(UUID.randomUUID());

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(NotFoundException.class);
    }

    // ---- requireStandingForTeam

    @Test
    void anOnTheDayOnlyCallerIsRefusedTheStandingRouteAs404FromThisClass() {
        // The service turns this 404 into a 403 for someone who has an on-the-day assignment on the team (squad()).
        Match m = match(ahead(Duration.ofDays(2)), true);
        onTheDay(m);

        assertThatThrownBy(() -> access.requireStandingForTeam(caller, teamId)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aStandingAssignmentOpensTheTeamAndAnEndedOneIs403() {
        season(LocalDate.now().plusYears(1));
        assertThat(access.requireStandingForTeam(caller, teamId).assignment().getKind()).isEqualTo(TeamManagerKind.SEASON);

        held.clear();
        season(LocalDate.now().minusDays(5));
        assertThatThrownBy(() -> access.requireStandingForTeam(caller, teamId)).isInstanceOf(TeamManagerAccessEndedException.class);
    }

    @Test
    void aStandingAssignmentForAnotherTeamIs404() {
        season(LocalDate.now().plusYears(1));

        assertThatThrownBy(() -> access.requireStandingForTeam(caller, otherTeamId)).isInstanceOf(NotFoundException.class);
    }

    // ---- best, activeAssignments, evaluate

    private static TeamManagerAccess.Held held(boolean active, Instant until) {
        return new TeamManagerAccess.Held(TeamManagerAssignment.builder().id(UUID.randomUUID()).build(), active, until);
    }

    @Test
    void bestPrefersOpenEndedThenTheLatestEndAndIgnoresInactive() {
        Instant soon = Instant.now().plusSeconds(60);
        Instant later = soon.plusSeconds(3600);
        TeamManagerAccess.Held openEnded = held(true, null);
        TeamManagerAccess.Held ends1 = held(true, soon);
        TeamManagerAccess.Held ends2 = held(true, later);
        TeamManagerAccess.Held ended = held(false, later.plusSeconds(99999));

        assertThat(TeamManagerAccess.best(List.of(ends1, ends2, ended))).contains(ends2);
        assertThat(TeamManagerAccess.best(List.of(ends1, openEnded, ends2))).contains(openEnded);
        assertThat(TeamManagerAccess.best(List.of(ended))).isEmpty();
        assertThat(TeamManagerAccess.best(List.of())).isEmpty();
    }

    @Test
    void coversAppliesTheSideAndScopeRulesOnPlainValues() {
        UUID matchId = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        TeamManagerAssignment matchOne = TeamManagerAssignment.builder().teamId(teamId).kind(TeamManagerKind.MATCH).matchId(matchId).build();
        TeamManagerAssignment sameTeamOtherMatch = TeamManagerAssignment.builder().teamId(teamId).kind(TeamManagerKind.MATCH)
                .matchId(UUID.randomUUID()).build();
        TeamManagerAssignment seasonOne = TeamManagerAssignment.builder().teamId(away).kind(TeamManagerKind.SEASON).seasonId(seasonId).build();
        TeamManagerAssignment otherTeam = TeamManagerAssignment.builder().teamId(otherTeamId).kind(TeamManagerKind.SEASON).seasonId(seasonId).build();

        assertThat(TeamManagerAccess.covers(matchOne, matchId, teamId, away, seasonId, null, Map.of())).isTrue();
        assertThat(TeamManagerAccess.covers(sameTeamOtherMatch, matchId, teamId, away, seasonId, null, Map.of())).isFalse();
        assertThat(TeamManagerAccess.covers(seasonOne, matchId, teamId, away, seasonId, null, Map.of())).isTrue(); // away side too
        assertThat(TeamManagerAccess.covers(otherTeam, matchId, teamId, away, seasonId, null, Map.of())).isFalse();
        assertThat(TeamManagerAccess.covers(seasonOne, matchId, teamId, away, UUID.randomUUID(), null, Map.of())).isFalse();
    }

    @Test
    void evaluateKeepsTheInputOrderAndFlagsEndedAssignmentsInactive() {
        Match live = match(ahead(Duration.ofDays(2)), true);
        Match gone = match(Instant.now().minus(Duration.ofDays(3)), true);
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.MATCH).matchId(live.getId()).build();
        TeamManagerAssignment b = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.MATCH).matchId(gone.getId()).build();

        List<TeamManagerAccess.Held> result = access.evaluate(List.of(b, a));

        assertThat(result).extracting(h -> h.assignment().getId()).containsExactly(b.getId(), a.getId());
        assertThat(result).extracting(TeamManagerAccess.Held::active).containsExactly(false, true);
        assertThat(access.evaluate(List.of())).isEmpty();
    }

    @Test
    void anAssignmentWhoseMatchIsGoneIsInactiveNotAnError() {
        held.add(TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(person.getId())
                .teamId(teamId).kind(TeamManagerKind.MATCH).matchId(UUID.randomUUID()).build());

        assertThat(access.activeAssignments(caller)).isEmpty();
        assertThat(access.hasAnyActive(caller)).isFalse();
    }

    @Test
    void activeAssignmentsIsEmptyForALoginWithNoPerson() {
        lenient().when(personRepository.findByKeycloakUserId("ghost")).thenReturn(Optional.empty());

        assertThat(access.activeAssignments(new TestingAuthenticationToken("ghost", null))).isEmpty();
        assertThat(access.activeAssignments(null)).isEmpty();
    }
}
