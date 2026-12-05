package com.cricketlegend.service.support;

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
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * The only authorisation for {@code /api/v1/me/team-manager/**} (docs/specs/164-team-manager.md): decided from the caller's
 * own {@link TeamManagerAssignment} rows, never from a role or a header, and never a spec 150 permission. The window rule
 * is {@link TeamManagerWindow}. A match the caller has no assignment for (or a team or match of another club) is a 404;
 * an assignment whose window has closed is a 403 {@link TeamManagerAccessEndedException}; a SUSPENDED caller is 403.
 * A standing (SEASON or LEAGUE) assignment also covers every match of its team in that season, or in that league and season.
 */
@Component
public class TeamManagerAccess {

    private static final Logger log = LoggerFactory.getLogger(TeamManagerAccess.class);

    /** An assignment the caller holds, with the instant its access ends (null when open-ended). */
    public record Held(TeamManagerAssignment assignment, boolean active, Instant activeUntil) {}

    private final PersonRepository personRepository;
    private final TeamManagerAssignmentRepository assignmentRepository;
    private final MatchRepository matchRepository;
    private final SeasonRepository seasonRepository;
    private final LeagueSeasonRepository leagueSeasonRepository;
    private final ClubProfileRepository clubProfileRepository;

    public TeamManagerAccess(
            PersonRepository personRepository,
            TeamManagerAssignmentRepository assignmentRepository,
            MatchRepository matchRepository,
            SeasonRepository seasonRepository,
            LeagueSeasonRepository leagueSeasonRepository,
            ClubProfileRepository clubProfileRepository) {
        this.personRepository = personRepository;
        this.assignmentRepository = assignmentRepository;
        this.matchRepository = matchRepository;
        this.seasonRepository = seasonRepository;
        this.leagueSeasonRepository = leagueSeasonRepository;
        this.clubProfileRepository = clubProfileRepository;
    }

    /** The caller's assignments that are active now; empty for a login with no person. */
    public List<Held> activeAssignments(Authentication authentication) {
        Person caller = caller(authentication);
        return caller == null ? List.of() : activeFor(caller.getId());
    }

    /** Whether the caller has at least one active assignment. */
    public boolean hasAnyActive(Authentication authentication) {
        return !activeAssignments(authentication).isEmpty();
    }

    /** The active assignments of a person already resolved (no suspended check; the caller did it). */
    public List<Held> activeFor(UUID personId) {
        return evaluateAll(assignmentRepository.findByPersonId(personId)).stream().filter(Held::active).toList();
    }

    /**
     * The assignment that gives the caller this match: a MATCH assignment for it, or a standing one covering it. 404 when
     * there is none; 403 {@code TEAM_MANAGER_ACCESS_ENDED} when there is one but none is active.
     */
    public Held requireForMatch(Authentication authentication, UUID matchId) {
        Person caller = caller(authentication);
        if (caller == null) {
            throw matchNotFound();
        }
        Match match = matchRepository.findById(matchId).orElseThrow(TeamManagerAccess::matchNotFound);
        List<TeamManagerAssignment> covering = assignmentRepository.findByPersonId(caller.getId()).stream()
                .filter(a -> covers(a, match))
                .toList();
        return pickActive(covering, TeamManagerAccess::matchNotFound);
    }

    /** The caller's standing (SEASON or LEAGUE) assignment for this team: 404 when none, 403 when only ended ones. */
    public Held requireStandingForTeam(Authentication authentication, UUID teamId) {
        Person caller = caller(authentication);
        if (caller == null) {
            throw teamNotFound();
        }
        List<TeamManagerAssignment> standing = assignmentRepository.findByPersonId(caller.getId()).stream()
                .filter(a -> a.getTeamId().equals(teamId) && a.getKind() != TeamManagerKind.MATCH)
                .toList();
        return pickActive(standing, TeamManagerAccess::teamNotFound);
    }

    // ------------------------------------------------------------------ internals

    private Held pickActive(List<TeamManagerAssignment> candidates, Supplier<NotFoundException> none) {
        if (candidates.isEmpty()) {
            throw none.get();
        }
        Optional<Held> best = best(evaluateAll(candidates));
        return best.orElseThrow(TeamManagerAccessEndedException::new);
    }

    /** The active assignment to rely on among several: open-ended first, then the latest end; empty when none is active. */
    public static Optional<Held> best(List<Held> evaluated) {
        return evaluated.stream()
                .filter(Held::active)
                .max(Comparator.comparing((Held h) -> h.activeUntil() == null)
                        .thenComparing(h -> h.activeUntil() == null ? Instant.MAX : h.activeUntil()));
    }

    /** Whether the assignment gives access to this match: its team is a side and the scope matches. */
    private boolean covers(TeamManagerAssignment a, Match match) {
        if (!a.getClubId().equals(match.getClubId())) {
            return false;
        }
        Map<UUID, LeagueSeason> leagueSeasons = a.getKind() == TeamManagerKind.LEAGUE
                ? leagueSeasonRepository.findById(a.getLeagueSeasonId()).map(ls -> Map.of(ls.getId(), ls)).orElse(Map.of())
                : Map.of();
        return covers(a, match.getId(), match.getHomeTeamId(), match.getAwayTeamId(), match.getSeasonId(),
                match.getLeagueId(), leagueSeasons);
    }

    /**
     * The scope rule on plain values, so a list can apply it with batched loads: the assignment's team is a side of the match
     * and the scope matches (the match itself, its season, or its league and season). {@code leagueSeasons} holds the league
     * seasons of the LEAGUE assignments by id.
     */
    public static boolean covers(
            TeamManagerAssignment a, UUID matchId, UUID homeTeamId, UUID awayTeamId, UUID seasonId, UUID leagueId,
            Map<UUID, LeagueSeason> leagueSeasons) {
        boolean side = a.getTeamId().equals(homeTeamId) || a.getTeamId().equals(awayTeamId);
        if (!side) {
            return false;
        }
        return switch (a.getKind()) {
            case MATCH -> matchId.equals(a.getMatchId());
            case SEASON -> a.getSeasonId() != null && a.getSeasonId().equals(seasonId);
            case LEAGUE -> {
                LeagueSeason ls = leagueSeasons.get(a.getLeagueSeasonId());
                yield ls != null && ls.getLeagueId().equals(leagueId) && ls.getSeasonId().equals(seasonId);
            }
        };
    }

    /**
     * Evaluates every assignment with batched loads of the matches, seasons, league seasons and club hours (a fixed number of
     * statements however many assignments), in the order given. For strips and lists that already hold the assignments.
     */
    public List<Held> evaluate(List<TeamManagerAssignment> assignments) {
        return evaluateAll(assignments);
    }

    private List<Held> evaluateAll(List<TeamManagerAssignment> assignments) {
        if (assignments.isEmpty()) {
            return List.of();
        }
        Set<UUID> matchIds = ids(assignments, TeamManagerKind.MATCH);
        Set<UUID> seasonIds = ids(assignments, TeamManagerKind.SEASON);
        Set<UUID> leagueSeasonIds = ids(assignments, TeamManagerKind.LEAGUE);
        Map<UUID, Match> matches = matchRepository.findAllById(matchIds).stream()
                .collect(Collectors.toMap(Match::getId, m -> m));
        Map<UUID, Season> seasons = seasonRepository.findAllById(seasonIds).stream()
                .collect(Collectors.toMap(Season::getId, s -> s));
        Map<UUID, LeagueSeason> leagueSeasons = leagueSeasonRepository.findAllById(leagueSeasonIds).stream()
                .collect(Collectors.toMap(LeagueSeason::getId, s -> s));
        Map<UUID, Integer> hoursByClub = new HashMap<>();
        for (UUID clubId : assignments.stream().map(TeamManagerAssignment::getClubId).collect(Collectors.toSet())) {
            hoursByClub.put(clubId, clubProfileRepository.findById(clubId)
                    .map(ClubProfile::getTeamManagerAccessHours).orElse(24));
        }
        Instant now = ServerClock.now();
        List<Held> result = new ArrayList<>();
        for (TeamManagerAssignment a : assignments) {
            TeamManagerWindow.Result window;
            switch (a.getKind()) {
                case MATCH -> {
                    Match m = matches.get(a.getMatchId());
                    window = m == null
                            ? new TeamManagerWindow.Result(false, null)
                            : TeamManagerWindow.evaluate(a.getKind(), m.getMatchDate(), m.isActive(),
                                    hoursByClub.get(a.getClubId()), null, now);
                }
                case SEASON -> {
                    Season s = seasons.get(a.getSeasonId());
                    window = s == null
                            ? new TeamManagerWindow.Result(false, null)
                            : TeamManagerWindow.evaluate(a.getKind(), null, true, 0, s.getEndDate(), now);
                }
                default -> {
                    LeagueSeason ls = leagueSeasons.get(a.getLeagueSeasonId());
                    window = ls == null
                            ? new TeamManagerWindow.Result(false, null)
                            : TeamManagerWindow.evaluate(a.getKind(), null, true, 0, ls.getEndDate(), now);
                }
            }
            result.add(new Held(a, window.active(), window.activeUntil()));
        }
        return result;
    }

    private static Set<UUID> ids(List<TeamManagerAssignment> assignments, TeamManagerKind kind) {
        Set<UUID> ids = new HashSet<>();
        for (TeamManagerAssignment a : assignments) {
            if (a.getKind() == kind && a.scopeId() != null) {
                ids.add(a.scopeId());
            }
        }
        return ids;
    }

    private Person caller(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        Person caller = personRepository.findByKeycloakUserId(authentication.getName()).orElse(null);
        if (caller != null && caller.getStatus() == PersonStatus.SUSPENDED) {
            log.warn("Suspended person refused on the team manager view: personId={}", caller.getId());
            throw new AccessDeniedException("This account is disabled.");
        }
        return caller;
    }

    private static NotFoundException matchNotFound() {
        return new NotFoundException("Match not found");
    }

    private static NotFoundException teamNotFound() {
        return new NotFoundException("Team not found");
    }
}
