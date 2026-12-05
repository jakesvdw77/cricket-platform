package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ScorerAccessEndedException;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/**
 * docs/specs/165 Test Plan, unit tier: the window (match start plus the club's shared hours, never stored) and the 404 / 403
 * {@code SCORER_ACCESS_ENDED} table of {@link ScorerAccess}. Against mocked repositories; the clock is the real one, so every
 * instant is far enough from now to be unambiguous. A team manager assignment or a spec 150 Scorer grant never reaches this
 * class: its only data source is {@link ScorerAssignmentRepository}.
 */
class ScorerAccessTest {

    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final ScorerAssignmentRepository assignmentRepository = mock(ScorerAssignmentRepository.class);
    private final MatchRepository matchRepository = mock(MatchRepository.class);
    private final ClubProfileRepository clubProfileRepository = mock(ClubProfileRepository.class);
    private final ScorerAccess access = new ScorerAccess(personRepository, assignmentRepository, matchRepository, clubProfileRepository);

    private final UUID clubId = UUID.randomUUID();
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);
    private Person person;
    private final List<ScorerAssignment> held = new ArrayList<>();
    private final Map<UUID, Match> matches = new HashMap<>();

    @BeforeEach
    void setUp() {
        person = Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Scorer").status(PersonStatus.ACTIVE).build();
        lenient().when(personRepository.findByKeycloakUserId("kc-caller")).thenReturn(Optional.of(person));
        lenient().when(assignmentRepository.findByPersonId(any(UUID.class))).thenAnswer(i -> List.copyOf(held));
        lenient().when(assignmentRepository.findByPersonIdAndMatchId(any(UUID.class), any(UUID.class))).thenAnswer(i -> {
            UUID matchId = i.getArgument(1);
            return held.stream().filter(a -> a.getMatchId().equals(matchId)).findFirst();
        });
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
    }

    private Match match(Instant start, boolean active) {
        Match m = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(UUID.randomUUID()).awayTeamName("Occasionals")
                .seasonId(UUID.randomUUID()).matchDate(start).active(active).build();
        lenient().when(matchRepository.findById(m.getId())).thenReturn(Optional.of(m));
        matches.put(m.getId(), m);
        return m;
    }

    private ScorerAssignment assigned(Match m) {
        ScorerAssignment a = ScorerAssignment.builder().id(UUID.randomUUID()).clubId(m.getClubId()).matchId(m.getId())
                .personId(person.getId()).build();
        held.add(a);
        return a;
    }

    private void clubHours(int hours) {
        lenient().when(clubProfileRepository.findById(clubId))
                .thenReturn(Optional.of(ClubProfile.builder().teamManagerAccessHours(hours).build()));
    }

    private static Instant ahead(Duration d) {
        return Instant.now().plus(d);
    }

    // ---- the 404 / 403 table

    @Test
    void anAssignedMatchOpensWithTheEndOfAccessTwentyFourHoursAfterTheStartByDefault() {
        Match m = match(ahead(Duration.ofDays(2)), true);
        assigned(m);

        ScorerAccess.Held result = access.requireForMatch(caller, m.getId());

        assertThat(result.active()).isTrue();
        assertThat(result.activeUntil()).isEqualTo(m.getMatchDate().plus(Duration.ofHours(24)));
    }

    @Test
    void aMatchTheCallerIsNotAssignedToIs404NotAnAccessRefusal() {
        Match mine = match(ahead(Duration.ofDays(2)), true);
        Match other = match(ahead(Duration.ofDays(3)), true);
        assigned(mine);

        assertThatThrownBy(() -> access.requireForMatch(caller, other.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anUnknownMatchAndALoginWithNoPersonAre404() {
        assertThatThrownBy(() -> access.requireForMatch(caller, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
        lenient().when(personRepository.findByKeycloakUserId("ghost")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> access.requireForMatch(new TestingAuthenticationToken("ghost", null), UUID.randomUUID()))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> access.requireForMatch(null, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anAssignmentOfAnotherClubNeverOpensTheMatch() {
        Match m = match(ahead(Duration.ofDays(2)), true);
        ScorerAssignment a = assigned(m);
        a.setClubId(UUID.randomUUID());

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aClosedWindowIs403WithTheScorerAccessEndedException() {
        Match m = match(Instant.now().minus(Duration.ofHours(25)), true);
        assigned(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId()))
                .isInstanceOf(ScorerAccessEndedException.class)
                .hasMessageContaining("ended");
        assertThat(ScorerAccessEndedException.CODE).isEqualTo("SCORER_ACCESS_ENDED");
    }

    @Test
    void aCancelledMatchEndsAccessAtOnceEvenBeforeItStarts() {
        Match m = match(ahead(Duration.ofDays(2)), false);
        assigned(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(ScorerAccessEndedException.class);
        assertThat(access.activeAssignments(caller)).isEmpty();
    }

    @Test
    void aSuspendedPersonIsRefusedWith403OnEveryEntryPoint() {
        person.setStatus(PersonStatus.SUSPENDED);
        Match m = match(ahead(Duration.ofDays(2)), true);
        assigned(m);

        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> access.activeAssignments(caller)).isInstanceOf(AccessDeniedException.class);
    }

    // ---- the window

    @Test
    void theWindowRunsFromTheMatchStartForTheClubHoursAndIsOpenBeforeTheStart() {
        Match justInside = match(Instant.now().minus(Duration.ofHours(23)), true);
        Match justOutside = match(Instant.now().minus(Duration.ofHours(25)), true);
        Match future = match(ahead(Duration.ofDays(30)), true);
        assigned(justInside);
        assigned(justOutside);
        assigned(future);

        assertThat(access.requireForMatch(caller, justInside.getId()).active()).isTrue();
        assertThat(access.requireForMatch(caller, future.getId()).active()).isTrue();
        assertThatThrownBy(() -> access.requireForMatch(caller, justOutside.getId())).isInstanceOf(ScorerAccessEndedException.class);
    }

    @Test
    void changingTheClubHoursChangesTheResultOnTheNextRequestForExistingAssignments() {
        Match m = match(Instant.now().minus(Duration.ofHours(30)), true);
        assigned(m);
        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(ScorerAccessEndedException.class);

        clubHours(48);
        ScorerAccess.Held widened = access.requireForMatch(caller, m.getId());
        assertThat(widened.active()).isTrue();
        assertThat(widened.activeUntil()).isEqualTo(m.getMatchDate().plus(Duration.ofHours(48)));

        clubHours(1);
        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(ScorerAccessEndedException.class);
    }

    @Test
    void aRescheduleMovesTheWindowWithTheMatch() {
        Match m = match(Instant.now().minus(Duration.ofDays(3)), true);
        assigned(m);
        assertThatThrownBy(() -> access.requireForMatch(caller, m.getId())).isInstanceOf(ScorerAccessEndedException.class);

        m.setMatchDate(ahead(Duration.ofDays(5)));

        ScorerAccess.Held moved = access.requireForMatch(caller, m.getId());
        assertThat(moved.active()).isTrue();
        assertThat(moved.activeUntil()).isEqualTo(m.getMatchDate().plus(Duration.ofHours(24)));
    }

    @Test
    void eachClubUsesItsOwnHoursSoTwoClubsWithDifferentSettingsEvaluateIndependently() {
        UUID otherClub = UUID.randomUUID();
        lenient().when(clubProfileRepository.findById(otherClub))
                .thenReturn(Optional.of(ClubProfile.builder().teamManagerAccessHours(2).build()));
        Instant start = Instant.now().minus(Duration.ofHours(10));
        Match defaultClub = match(start, true); // 24 hours: still open
        Match shortClub = match(start, true);
        shortClub.setClubId(otherClub); // 2 hours: closed
        assigned(defaultClub);
        assigned(shortClub);

        List<ScorerAccess.Held> result = access.evaluate(List.copyOf(held));

        assertThat(result).extracting(ScorerAccess.Held::active).containsExactly(true, false);
    }

    @Test
    void aClubWithNoProfileFallsBackToTwentyFourHours() {
        lenient().when(clubProfileRepository.findById(clubId)).thenReturn(Optional.empty());
        Match inside = match(Instant.now().minus(Duration.ofHours(20)), true);
        Match outside = match(Instant.now().minus(Duration.ofHours(30)), true);
        assigned(inside);
        assigned(outside);

        assertThat(access.evaluate(List.copyOf(held))).extracting(ScorerAccess.Held::active).containsExactly(true, false);
    }

    // ---- activeAssignments, evaluate

    @Test
    void activeAssignmentsKeepsOnlyOpenWindowsAndIsEmptyForALoginWithNoPerson() {
        Match live = match(ahead(Duration.ofDays(2)), true);
        Match gone = match(Instant.now().minus(Duration.ofDays(3)), true);
        assigned(live);
        assigned(gone);
        lenient().when(personRepository.findByKeycloakUserId("ghost")).thenReturn(Optional.empty());

        assertThat(access.activeAssignments(caller)).extracting(h -> h.assignment().getMatchId()).containsExactly(live.getId());
        assertThat(access.activeAssignments(new TestingAuthenticationToken("ghost", null))).isEmpty();
        assertThat(access.activeAssignments(null)).isEmpty();
    }

    @Test
    void evaluateKeepsTheInputOrderAndAnAssignmentWhoseMatchIsGoneIsInactiveNotAnError() {
        Match live = match(ahead(Duration.ofDays(2)), true);
        Match gone = match(Instant.now().minus(Duration.ofDays(3)), true);
        ScorerAssignment a = assigned(live);
        ScorerAssignment b = assigned(gone);
        ScorerAssignment orphan = ScorerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).matchId(UUID.randomUUID())
                .personId(person.getId()).build();

        List<ScorerAccess.Held> result = access.evaluate(List.of(b, orphan, a));

        assertThat(result).extracting(h -> h.assignment().getId()).containsExactly(b.getId(), orphan.getId(), a.getId());
        assertThat(result).extracting(ScorerAccess.Held::active).containsExactly(false, false, true);
        assertThat(access.evaluate(List.of())).isEmpty();
    }
}
