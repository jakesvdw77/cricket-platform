package com.cricketlegend.service.support;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ScorerAccessEndedException;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * The only authorisation for {@code /api/v1/me/scorer/**} (docs/specs/165-scorer-role.md), a sibling of
 * {@link TeamManagerAccess}: decided from the caller's own {@link ScorerAssignment} rows, never from a role, a header, a team
 * manager assignment or a spec 150 Scorer grant. The window is {@link TeamManagerWindow#evaluate} for kind MATCH (the club's one
 * shared hours setting), never a copy. A match the caller has no assignment for, or one of another club, is a 404; an assignment
 * whose window has closed (or whose match was cancelled) is a 403 {@link ScorerAccessEndedException}; a SUSPENDED caller is 403.
 */
@Component
public class ScorerAccess {

    private static final Logger log = LoggerFactory.getLogger(ScorerAccess.class);
    private static final int DEFAULT_ACCESS_HOURS = 24;

    /** An assignment the caller holds, with the instant its access ends. */
    public record Held(ScorerAssignment assignment, boolean active, Instant activeUntil) {}

    private final PersonRepository personRepository;
    private final ScorerAssignmentRepository assignmentRepository;
    private final MatchRepository matchRepository;
    private final ClubProfileRepository clubProfileRepository;

    public ScorerAccess(
            PersonRepository personRepository,
            ScorerAssignmentRepository assignmentRepository,
            MatchRepository matchRepository,
            ClubProfileRepository clubProfileRepository) {
        this.personRepository = personRepository;
        this.assignmentRepository = assignmentRepository;
        this.matchRepository = matchRepository;
        this.clubProfileRepository = clubProfileRepository;
    }

    /** The caller's assignments that are active now; empty for a login with no person. */
    public List<Held> activeAssignments(Authentication authentication) {
        Person caller = caller(authentication);
        return caller == null ? List.of() : activeFor(caller.getId());
    }

    /** The active assignments of a person already resolved (no suspended check; the caller did it). */
    public List<Held> activeFor(UUID personId) {
        return evaluate(assignmentRepository.findByPersonId(personId)).stream().filter(Held::active).toList();
    }

    /**
     * The caller's assignment for this match. 404 when there is none (or the match is another club's); 403
     * {@code SCORER_ACCESS_ENDED} when there is one but its window has closed or the match was cancelled.
     */
    public Held requireForMatch(Authentication authentication, UUID matchId) {
        Person caller = caller(authentication);
        if (caller == null) {
            throw matchNotFound();
        }
        Match match = matchRepository.findById(matchId).orElseThrow(ScorerAccess::matchNotFound);
        ScorerAssignment assignment = assignmentRepository.findByPersonIdAndMatchId(caller.getId(), matchId)
                .filter(a -> a.getClubId().equals(match.getClubId()))
                .orElseThrow(ScorerAccess::matchNotFound);
        Held held = evaluate(List.of(assignment)).get(0);
        if (!held.active()) {
            throw new ScorerAccessEndedException();
        }
        return held;
    }

    /**
     * Evaluates every assignment with batched loads of the matches and club hours (a fixed number of statements however many
     * assignments), in the order given. For strips and lists that already hold the assignments.
     */
    public List<Held> evaluate(List<ScorerAssignment> assignments) {
        if (assignments.isEmpty()) {
            return List.of();
        }
        Map<UUID, Match> matches = matchRepository
                .findAllById(assignments.stream().map(ScorerAssignment::getMatchId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Match::getId, m -> m));
        Map<UUID, Integer> hoursByClub = new HashMap<>();
        for (UUID clubId : assignments.stream().map(ScorerAssignment::getClubId).collect(Collectors.toSet())) {
            hoursByClub.put(clubId, clubProfileRepository.findById(clubId)
                    .map(ClubProfile::getTeamManagerAccessHours).orElse(DEFAULT_ACCESS_HOURS));
        }
        Instant now = ServerClock.now();
        List<Held> result = new ArrayList<>();
        for (ScorerAssignment a : assignments) {
            Match m = matches.get(a.getMatchId());
            TeamManagerWindow.Result window = m == null
                    ? new TeamManagerWindow.Result(false, null)
                    : TeamManagerWindow.evaluate(TeamManagerKind.MATCH, m.getMatchDate(), m.isActive(),
                            hoursByClub.get(a.getClubId()), null, now);
            result.add(new Held(a, window.active(), window.activeUntil()));
        }
        return result;
    }

    private Person caller(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        Person caller = personRepository.findByKeycloakUserId(authentication.getName()).orElse(null);
        if (caller != null && caller.getStatus() == PersonStatus.SUSPENDED) {
            log.warn("Suspended person refused on the scorer view: personId={}", caller.getId());
            throw new AccessDeniedException("This account is disabled.");
        }
        return caller;
    }

    private static NotFoundException matchNotFound() {
        return new NotFoundException("Match not found");
    }
}
