package com.cricketlegend.service.support;

import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.TeamManagerStripDto;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * docs/specs/164: the team manager strip of the Matches and Team Selection cards, for a whole page of matches in a fixed
 * number of statements (one for the MATCH assignments, one for the standing ones, plus the batched window evaluation, the
 * league seasons and the people), never one query per card. Ended assignments appear too, so a past match still shows who managed it (the window rule
 * {@link TeamManagerWindow} decides access elsewhere, applied through {@link TeamManagerAccess#evaluate}). A strip carries a name, a kind and the end
 * of access, nothing else.
 */
@Component
public class TeamManagerStrips {

    /** The few values of a match the strips need, so callers holding an entity or a DTO can both use this. */
    public record MatchRef(UUID matchId, UUID homeTeamId, UUID awayTeamId, UUID seasonId, UUID leagueId) {}

    /** The strips of a page of matches, by match and side. */
    public static final class Result {
        private final Map<UUID, Map<UUID, List<TeamManagerStripDto>>> byMatchAndTeam;

        Result(Map<UUID, Map<UUID, List<TeamManagerStripDto>>> byMatchAndTeam) {
            this.byMatchAndTeam = byMatchAndTeam;
        }

        /** No managers anywhere. */
        public static Result none() {
            return new Result(Map.of());
        }

        /** The managers of one club team for one match (empty when none). */
        public List<TeamManagerStripDto> forSide(UUID matchId, UUID teamId) {
            if (matchId == null || teamId == null) {
                return List.of();
            }
            return byMatchAndTeam.getOrDefault(matchId, Map.of()).getOrDefault(teamId, List.of());
        }

        /** The managers of every side of the match, standing first. */
        public List<TeamManagerStripDto> forMatch(UUID matchId) {
            List<TeamManagerStripDto> all = new ArrayList<>();
            if (matchId == null) {
                return all;
            }
            byMatchAndTeam.getOrDefault(matchId, Map.of()).values().forEach(all::addAll);
            all.sort(ORDER);
            return all;
        }
    }

    private static final Comparator<TeamManagerStripDto> ORDER = Comparator
            .comparing((TeamManagerStripDto s) -> s.kind() == TeamManagerKind.MATCH)
            .thenComparing(TeamManagerStripDto::name, String.CASE_INSENSITIVE_ORDER);

    private final TeamManagerAssignmentRepository assignmentRepository;
    private final TeamManagerAccess teamManagerAccess;
    private final PersonRepository personRepository;
    private final LeagueSeasonRepository leagueSeasonRepository;

    public TeamManagerStrips(
            TeamManagerAssignmentRepository assignmentRepository,
            TeamManagerAccess teamManagerAccess,
            PersonRepository personRepository,
            LeagueSeasonRepository leagueSeasonRepository) {
        this.assignmentRepository = assignmentRepository;
        this.teamManagerAccess = teamManagerAccess;
        this.personRepository = personRepository;
        this.leagueSeasonRepository = leagueSeasonRepository;
    }

    public Result load(Collection<MatchRef> matches) {
        if (matches.isEmpty()) {
            return new Result(Map.of());
        }
        Set<UUID> matchIds = new HashSet<>();
        Set<UUID> teamIds = new HashSet<>();
        for (MatchRef m : matches) {
            matchIds.add(m.matchId());
            if (m.homeTeamId() != null) {
                teamIds.add(m.homeTeamId());
            }
            if (m.awayTeamId() != null) {
                teamIds.add(m.awayTeamId());
            }
        }
        List<TeamManagerAssignment> assignments = new ArrayList<>(assignmentRepository.findByMatchIdIn(matchIds));
        if (!teamIds.isEmpty()) {
            assignments.addAll(assignmentRepository.findByTeamIdInAndKindNot(teamIds, TeamManagerKind.MATCH));
        }
        if (assignments.isEmpty()) {
            return new Result(Map.of());
        }
        // Ended assignments are listed too: the strip says who manages or managed a match, and a past match keeps its manager. Whether the
        // person can still open anything is decided elsewhere (TeamManagerAccess), never by this display.
        Map<UUID, TeamManagerAccess.Held> active = new HashMap<>();
        for (TeamManagerAccess.Held held : teamManagerAccess.evaluate(assignments)) {
            active.put(held.assignment().getId(), held);
        }
        if (active.isEmpty()) {
            return new Result(Map.of());
        }
        Set<UUID> leagueSeasonIds = active.values().stream()
                .map(h -> h.assignment().getLeagueSeasonId())
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        Map<UUID, LeagueSeason> leagueSeasons = leagueSeasonIds.isEmpty() ? Map.of()
                : leagueSeasonRepository.findAllById(leagueSeasonIds).stream()
                        .collect(Collectors.toMap(LeagueSeason::getId, ls -> ls));
        Map<UUID, Person> people = personRepository
                .findAllById(active.values().stream().map(h -> h.assignment().getPersonId()).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Person::getId, p -> p));

        Map<UUID, Map<UUID, List<TeamManagerStripDto>>> out = new HashMap<>();
        for (MatchRef m : matches) {
            for (TeamManagerAccess.Held held : active.values()) {
                TeamManagerAssignment a = held.assignment();
                if (!TeamManagerAccess.covers(a, m.matchId(), m.homeTeamId(), m.awayTeamId(), m.seasonId(), m.leagueId(),
                        leagueSeasons)) {
                    continue;
                }
                Person person = people.get(a.getPersonId());
                if (person == null) {
                    continue;
                }
                out.computeIfAbsent(m.matchId(), k -> new HashMap<>())
                        .computeIfAbsent(a.getTeamId(), k -> new ArrayList<>())
                        .add(new TeamManagerStripDto(a.getTeamId(), LinkRequestMapper.fullName(person), a.getKind(), held.activeUntil()));
            }
        }
        out.values().forEach(byTeam -> byTeam.values().forEach(list -> list.sort(ORDER)));
        return new Result(out);
    }
}
