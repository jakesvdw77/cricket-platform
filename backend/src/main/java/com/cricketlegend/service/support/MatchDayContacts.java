package com.cricketlegend.service.support;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSelectionState;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.MatchDayContactDto;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * docs/specs/172: the one visibility rule for the match-day contact, used by the Hub match detail (names only) and by the
 * separate number read. A team manager is offered to a held player only when the player is selected in an announced side of
 * the match, the match is not cancelled, now is between 18:00 on the evening before the match and the end of the manager's
 * window ({@link TeamManagerWindow} for the match start plus the club's hours; a standing assignment must also be active
 * through {@link TeamManagerAccess}), and the manager has a phone on record. Never returns a number from {@link #contacts}.
 */
@Component
public class MatchDayContacts {

    public static final String ROLE_LABEL = "Team Manager";
    static final int EVENING_HOUR = 18;

    /** A manager who may be called: the person (the number is read from it only by the separate read). */
    public record Offer(Person manager) {}

    private final TeamManagerAssignmentRepository assignmentRepository;
    private final TeamManagerAccess teamManagerAccess;
    private final LeagueSeasonRepository leagueSeasonRepository;
    private final ClubProfileRepository clubProfileRepository;
    private final PersonRepository personRepository;

    public MatchDayContacts(
            TeamManagerAssignmentRepository assignmentRepository,
            TeamManagerAccess teamManagerAccess,
            LeagueSeasonRepository leagueSeasonRepository,
            ClubProfileRepository clubProfileRepository,
            PersonRepository personRepository) {
        this.assignmentRepository = assignmentRepository;
        this.teamManagerAccess = teamManagerAccess;
        this.leagueSeasonRepository = leagueSeasonRepository;
        this.clubProfileRepository = clubProfileRepository;
        this.personRepository = personRepository;
    }

    /** The names (never numbers) a held player may call now; empty outside the rule. */
    public List<MatchDayContactDto> contacts(
            HeldPlayer held, Match m, Set<UUID> myTeams, List<MatchSide> sides,
            Map<UUID, List<MatchSidePlayer>> playersBySide, Instant now) {
        return offers(held, m, myTeams, sides, playersBySide, now).stream()
                .map(o -> new MatchDayContactDto(o.manager().getId(), o.manager().getFirstName(), ROLE_LABEL))
                .toList();
    }

    /** The managers a held player may call now (each with a non-blank phone), in assignment order; empty outside the rule. */
    public List<Offer> offers(
            HeldPlayer held, Match m, Set<UUID> myTeams, List<MatchSide> sides,
            Map<UUID, List<MatchSidePlayer>> playersBySide, Instant now) {
        if (!m.isActive() || m.getMatchDate() == null || myTeams == null || myTeams.isEmpty()
                || MySelectionRule.state(sides, playersBySide, myTeams, held.profile().getId()) != MatchSelectionState.SELECTED) {
            return List.of();
        }
        int hours = clubProfileRepository.findById(m.getClubId()).map(ClubProfile::getTeamManagerAccessHours).orElse(24);
        if (now.isBefore(ServerClock.eveningBefore(m.getMatchDate(), EVENING_HOUR))
                || !TeamManagerWindow.evaluate(TeamManagerKind.MATCH, m.getMatchDate(), true, hours, null, now).active()) {
            return List.of();
        }
        List<UUID> sideTeams = new ArrayList<>();
        if (m.getHomeTeamId() != null && myTeams.contains(m.getHomeTeamId())) {
            sideTeams.add(m.getHomeTeamId());
        }
        if (m.getAwayTeamId() != null && myTeams.contains(m.getAwayTeamId())) {
            sideTeams.add(m.getAwayTeamId());
        }
        List<TeamManagerAssignment> rows = assignmentRepository.findByTeamIdIn(sideTeams);
        if (rows.isEmpty()) {
            return List.of();
        }
        Set<UUID> leagueSeasonIds = rows.stream().map(TeamManagerAssignment::getLeagueSeasonId)
                .filter(java.util.Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, LeagueSeason> leagueSeasons = leagueSeasonRepository.findAllById(leagueSeasonIds).stream()
                .collect(Collectors.toMap(LeagueSeason::getId, ls -> ls));
        List<TeamManagerAssignment> covering = rows.stream()
                .filter(a -> a.getClubId().equals(m.getClubId()))
                .filter(a -> TeamManagerAccess.covers(a, m.getId(), m.getHomeTeamId(), m.getAwayTeamId(), m.getSeasonId(),
                        m.getLeagueId(), leagueSeasons))
                .toList();
        Map<UUID, Person> people = personRepository.findAllById(
                covering.stream().map(TeamManagerAssignment::getPersonId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Person::getId, p -> p));
        Map<UUID, Offer> offers = new LinkedHashMap<>();
        for (TeamManagerAccess.Held h : teamManagerAccess.evaluate(covering)) {
            Person p = people.get(h.assignment().getPersonId());
            if (h.active() && p != null && p.getPhone() != null && !p.getPhone().isBlank()) {
                offers.putIfAbsent(p.getId(), new Offer(p));
            }
        }
        return new ArrayList<>(offers.values());
    }
}
