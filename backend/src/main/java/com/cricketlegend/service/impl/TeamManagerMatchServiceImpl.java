package com.cricketlegend.service.impl;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueAffiliation;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.LeaguePlayingConditions;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSideBowlingPlan;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.MatchSquadMember;
import com.cricketlegend.domain.MyMatchStatus;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayingRole;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.dto.MatchResultDto;
import com.cricketlegend.dto.MyFieldDto;
import com.cricketlegend.dto.MyMatchRefDto;
import com.cricketlegend.dto.MyMatchTeamDto;
import com.cricketlegend.dto.TeamManagerContactDto;
import com.cricketlegend.dto.TeamManagerBowlerDto;
import com.cricketlegend.dto.TeamManagerMatchDto;
import com.cricketlegend.dto.TeamManagerMatchSummaryDto;
import com.cricketlegend.dto.TeamManagerPlayerDto;
import com.cricketlegend.dto.TeamManagerPlayingConditionsDto;
import com.cricketlegend.dto.TeamManagerSquadDto;
import com.cricketlegend.dto.UpdateTeamManagerLinksRequest;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.mapper.MyLeagueMapper;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeaguePlayingConditionsRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.MatchSideBowlingPlanRepository;
import com.cricketlegend.repository.MatchSidePlayerRepository;
import com.cricketlegend.repository.MatchSideRepository;
import com.cricketlegend.repository.MatchSquadMemberRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import com.cricketlegend.service.MyFieldService;
import com.cricketlegend.service.ResultService;
import com.cricketlegend.service.TeamManagerMatchService;
import com.cricketlegend.service.support.HttpsLink;
import com.cricketlegend.service.support.LeagueSide;
import com.cricketlegend.service.support.ServerClock;
import com.cricketlegend.service.support.TeamManagerAccess;
import com.cricketlegend.service.support.TeamManagerContacts;
import com.cricketlegend.service.support.TeamManagerNotes;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/164 (team manager view). Authorised only by {@link TeamManagerAccess}; the club, team and our side always come
 * from the caller's own assignment, never from the request. The line-up is always in batting order whatever the side's
 * show-batting-order setting says (rule 7), shown even when not announced, and the twelfth man is last. Contacts are chosen only
 * by {@link TeamManagerContacts}; no email, date of birth, address, medical detail or person id is ever mapped. The response is
 * built by hand in {@code build*} methods, like the other {@code My*} read services, and uses {@link ServerClock} for the time.
 */
@Service
class TeamManagerMatchServiceImpl implements TeamManagerMatchService {

    private static final Logger log = LoggerFactory.getLogger(TeamManagerMatchServiceImpl.class);

    /** Upper bound on the matches read for standing assignments (they cover a whole season). */
    private static final int STANDING_READ = 200;
    private static final int DEFAULT_ACCESS_HOURS = 24;
    private static final long MAX_ACCESS_HOURS = 168;

    private final TeamManagerAccess access;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final LeagueRepository leagueRepository;
    private final LeagueSeasonRepository leagueSeasonRepository;
    private final LeagueAffiliationRepository affiliationRepository;
    private final LeaguePlayingConditionsRepository conditionsRepository;
    private final SeasonRepository seasonRepository;
    private final MatchSideRepository sideRepository;
    private final MatchSidePlayerRepository sidePlayerRepository;
    private final MatchSideBowlingPlanRepository bowlingPlanRepository;
    private final MatchSquadMemberRepository matchSquadRepository;
    private final TeamSquadMemberRepository teamSquadRepository;
    private final PlayerProfileRepository profileRepository;
    private final PersonRepository personRepository;
    private final ClubProfileRepository clubProfileRepository;
    private final ResultService resultService;
    private final MyFieldService fieldService;
    private final MyLeagueMapper leagueMapper;

    TeamManagerMatchServiceImpl(
            TeamManagerAccess access,
            MatchRepository matchRepository,
            TeamRepository teamRepository,
            LeagueRepository leagueRepository,
            LeagueSeasonRepository leagueSeasonRepository,
            LeagueAffiliationRepository affiliationRepository,
            LeaguePlayingConditionsRepository conditionsRepository,
            SeasonRepository seasonRepository,
            MatchSideRepository sideRepository,
            MatchSidePlayerRepository sidePlayerRepository,
            MatchSideBowlingPlanRepository bowlingPlanRepository,
            MatchSquadMemberRepository matchSquadRepository,
            TeamSquadMemberRepository teamSquadRepository,
            PlayerProfileRepository profileRepository,
            PersonRepository personRepository,
            ClubProfileRepository clubProfileRepository,
            ResultService resultService,
            MyFieldService fieldService,
            MyLeagueMapper leagueMapper) {
        this.access = access;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.leagueRepository = leagueRepository;
        this.leagueSeasonRepository = leagueSeasonRepository;
        this.affiliationRepository = affiliationRepository;
        this.conditionsRepository = conditionsRepository;
        this.seasonRepository = seasonRepository;
        this.sideRepository = sideRepository;
        this.sidePlayerRepository = sidePlayerRepository;
        this.bowlingPlanRepository = bowlingPlanRepository;
        this.matchSquadRepository = matchSquadRepository;
        this.teamSquadRepository = teamSquadRepository;
        this.profileRepository = profileRepository;
        this.personRepository = personRepository;
        this.clubProfileRepository = clubProfileRepository;
        this.resultService = resultService;
        this.fieldService = fieldService;
        this.leagueMapper = leagueMapper;
    }

    // ------------------------------------------------------------------ list

    @Override
    @Transactional(readOnly = true)
    public List<TeamManagerMatchSummaryDto> matches(Authentication authentication) {
        List<TeamManagerAccess.Held> held = access.activeAssignments(authentication);
        if (held.isEmpty()) {
            return List.of();
        }
        Instant now = ServerClock.now();
        Map<UUID, LeagueSeason> leagueSeasons = leagueSeasonsOf(held);
        Map<UUID, Match> candidates = candidateMatches(held, leagueSeasons, now);
        if (candidates.isEmpty()) {
            return List.of();
        }
        Map<UUID, Integer> hoursByClub = hoursByClub(held);

        // Each match with the assignment to rely on (open-ended first, then the latest end).
        Map<UUID, TeamManagerAccess.Held> chosen = new LinkedHashMap<>();
        for (Match m : candidates.values()) {
            List<TeamManagerAccess.Held> covering = held.stream()
                    .filter(h -> inWindowForList(h, m, now, hoursByClub, leagueSeasons))
                    .toList();
            TeamManagerAccess.best(covering).ifPresent(h -> chosen.put(m.getId(), h));
        }
        if (chosen.isEmpty()) {
            return List.of();
        }
        List<Match> matches = chosen.keySet().stream().map(candidates::get).toList();
        UUID clubId = chosen.values().iterator().next().assignment().getClubId();
        Map<UUID, MatchResultDto> published = resultService.publishedResults(clubId,
                matches.stream().map(Match::getId).toList());
        Map<UUID, Team> teams = teamsOf(matches);
        Map<UUID, League> leagues = leaguesOf(matches);
        Map<String, MatchSide> sideByKey = new HashMap<>();
        for (MatchSide side : sideRepository.findByMatchIdIn(matches.stream().map(Match::getId).toList())) {
            sideByKey.put(sideKey(side.getMatchId(), side.getTeamId()), side);
        }

        List<TeamManagerMatchSummaryDto> rows = new ArrayList<>();
        for (Match m : matches) {
            TeamManagerAccess.Held h = chosen.get(m.getId());
            UUID teamId = h.assignment().getTeamId();
            MatchPhase phase = phaseOf(m, published.containsKey(m.getId()), now);
            LeagueSide home = MyLeagueServiceImpl.side(m.getHomeTeamId(), m.getHomeTeamName(), m.getHomeTeamLogoUrl(), teams, "Home team");
            LeagueSide away = MyLeagueServiceImpl.side(m.getAwayTeamId(), m.getAwayTeamName(), m.getAwayTeamLogoUrl(), teams, "Away team");
            League league = m.getLeagueId() == null ? null : leagues.get(m.getLeagueId());
            MatchSide side = sideByKey.get(sideKey(m.getId(), teamId));
            rows.add(new TeamManagerMatchSummaryDto(
                    m.getId(), teamId, ServerClock.localDate(m.getMatchDate()), ServerClock.localTime(m.getMatchDate()),
                    phase, new MyMatchTeamDto(home.name(), home.logoUrl()), new MyMatchTeamDto(away.name(), away.logoUrl()),
                    league == null ? null : league.getName(), MyLeagueServiceImpl.blankToNull(m.getVenue()),
                    h.assignment().getKind(), h.activeUntil(), side != null && side.isAnnounced()));
        }
        Comparator<TeamManagerMatchSummaryDto> bySoonest = Comparator
                .comparing(TeamManagerMatchSummaryDto::date)
                .thenComparing(r -> r.time() == null ? MatchPhase.DEFAULT_START : r.time());
        List<TeamManagerMatchSummaryDto> ahead = rows.stream()
                .filter(r -> r.phase() != MatchPhase.RECENT).sorted(bySoonest).toList();
        List<TeamManagerMatchSummaryDto> recent = rows.stream()
                .filter(r -> r.phase() == MatchPhase.RECENT).sorted(bySoonest.reversed()).toList();
        List<TeamManagerMatchSummaryDto> ordered = new ArrayList<>(ahead);
        ordered.addAll(recent);
        return ordered;
    }

    // ----------------------------------------------------------------- match

    @Override
    @Transactional(readOnly = true)
    public TeamManagerMatchDto match(Authentication authentication, UUID matchId) {
        TeamManagerAccess.Held held = access.requireForMatch(authentication, matchId);
        TeamManagerAssignment assignment = held.assignment();
        Match m = matchRepository.findById(matchId).orElseThrow(() -> new NotFoundException("Match not found"));
        UUID teamId = assignment.getTeamId();
        UUID clubId = assignment.getClubId();
        Instant now = ServerClock.now();

        Map<UUID, Team> teams = teamsOf(List.of(m));
        League league = m.getLeagueId() == null ? null : leagueRepository.findById(m.getLeagueId()).orElse(null);
        Season season = seasonRepository.findById(m.getSeasonId()).orElse(null);
        MatchResultDto published = resultService.publishedResults(clubId, List.of(m.getId())).get(m.getId());
        MatchPhase phase = phaseOf(m, published != null, now);
        MyMatchStatus status = published != null ? MyMatchStatus.PLAYED
                : !m.isActive() ? MyMatchStatus.CANCELLED : MyMatchStatus.UPCOMING;

        boolean ourSideHome = teamId.equals(m.getHomeTeamId());
        LeagueSide home = MyLeagueServiceImpl.side(m.getHomeTeamId(), m.getHomeTeamName(), m.getHomeTeamLogoUrl(), teams, "Home team");
        LeagueSide away = MyLeagueServiceImpl.side(m.getAwayTeamId(), m.getAwayTeamName(), m.getAwayTeamLogoUrl(), teams, "Away team");
        LeagueSide ours = ourSideHome ? home : away;
        LeagueSide theirs = ourSideHome ? away : home;

        MyFieldDto field = m.getPlayingAreaId() == null ? null
                : fieldService.describe(clubId, Set.of(m.getPlayingAreaId())).stream().findFirst().orElse(null);

        MatchSide side = sideRepository.findByMatchIdAndTeamId(m.getId(), teamId).orElse(null);
        Lineup lineup = buildLineup(m, teamId, side);
        int contactCount = lineup.players().stream().mapToInt(p -> p.contacts().size()).sum();

        TeamManagerPlayingConditionsDto conditions = conditionsFor(
                league, m.getSeasonId(), season == null ? null : season.getLabel());
        log.info("Team manager match read: assignment={} match={} team={} players={} contacts={}",
                assignment.getId(), m.getId(), teamId, lineup.players().size(), contactCount);

        return new TeamManagerMatchDto(
                m.getId(), teamId, ServerClock.localDate(m.getMatchDate()), ServerClock.localTime(m.getMatchDate()),
                phase, status, MyLeagueServiceImpl.blankToNull(m.getVenue()),
                field == null ? null : field.id(), field == null ? null : field.name(),
                field == null ? null : field.latitude(), field == null ? null : field.longitude(),
                field == null ? null : field.accessLatitude(), field == null ? null : field.accessLongitude(),
                field == null ? null : field.accessNote(),
                new MyMatchTeamDto(ours.name(), ours.logoUrl()), new MyMatchTeamDto(theirs.name(), theirs.logoUrl()),
                ourSideHome,
                league == null ? null : new MyMatchRefDto(league.getId(), league.getName()),
                season == null ? null : new MyMatchRefDto(season.getId(), season.getLabel()),
                assignment.getKind(), held.activeUntil(), side != null && side.isAnnounced(), side != null,
                lineup.captain(), lineup.keeper(), lineup.players(),
                TeamManagerNotes.fromStored(assignment.getNotes()), conditions, bowlingPlanOf(side),
                HttpsLink.parse(m.getScoringUrl()) == null ? null : m.getScoringUrl().trim(),
                HttpsLink.parse(m.getStreamingUrl()) == null ? null : m.getStreamingUrl().trim());
    }

    /** The side's bowling plan in order with full names and no ids; empty with no saved side or no plan. */
    private List<TeamManagerBowlerDto> bowlingPlanOf(MatchSide side) {
        if (side == null) {
            return List.of();
        }
        List<MatchSideBowlingPlan> rows = bowlingPlanRepository.findByMatchSideIdOrderByPosition(side.getId());
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<UUID, PlayerProfile> profiles = profilesById(rows.stream().map(MatchSideBowlingPlan::getPlayerId).toList());
        Map<UUID, Person> people = peopleOf(profiles.values());
        List<TeamManagerBowlerDto> bowlers = new ArrayList<>();
        int position = 1;
        for (MatchSideBowlingPlan row : rows) {
            PlayerProfile profile = profiles.get(row.getPlayerId());
            Person person = profile == null ? null : people.get(profile.getPersonId());
            if (person == null) {
                continue;
            }
            bowlers.add(new TeamManagerBowlerDto(
                    position++, person.getFirstName(), person.getLastName(), row.getPlannedOvers(), row.getNote()));
        }
        return bowlers;
    }

    // ----------------------------------------------------------------- squad

    @Override
    @Transactional
    public TeamManagerMatchDto updateLinks(Authentication authentication, UUID matchId, UpdateTeamManagerLinksRequest request) {
        TeamManagerAccess.Held held = access.requireForMatch(authentication, matchId);
        Match m = matchRepository.findById(matchId).orElseThrow(() -> new NotFoundException("Match not found"));
        String scoring = validLink(request.scoringUrl(), "scoringUrl");
        String streaming = validLink(request.streamingUrl(), "streamingUrl"); // both checked before either is set
        m.setScoringUrl(scoring);
        m.setStreamingUrl(streaming);
        matchRepository.save(m);
        log.info("Team manager links updated: assignment={} match={} scoring={} streaming={}", held.assignment().getId(), matchId,
                m.getScoringUrl() != null, m.getStreamingUrl() != null);
        return match(authentication, matchId);
    }

    /**
     * Blank clears the link; otherwise it must be an https URL with a host (the same rule the Hub re-applies on read). Deliberately stricter
     * than the club manager's write ({@code MatchServiceImpl.validateLink} also allows http): a stand-in may only save a link the Hub will show.
     */
    private static String validLink(String value, String field) {
        if (value == null || value.isBlank()) {
            return null;
        }
        if (HttpsLink.parse(value) == null) {
            throw new ValidationException(field + " must be an https link");
        }
        return value.trim();
    }

    @Override
    @Transactional(readOnly = true)
    public TeamManagerSquadDto squad(Authentication authentication, UUID teamId) {
        TeamManagerAccess.Held held;
        try {
            held = access.requireStandingForTeam(authentication, teamId);
        } catch (NotFoundException e) {
            boolean onTheDay = access.activeAssignments(authentication).stream()
                    .anyMatch(h -> h.assignment().getTeamId().equals(teamId));
            if (onTheDay) {
                throw new AccessDeniedException("The squad is for a standing team manager");
            }
            throw e;
        }
        TeamManagerAssignment assignment = held.assignment();
        Team team = teamRepository.findById(teamId)
                .filter(t -> assignment.getClubId().equals(t.getClubId()))
                .orElseThrow(() -> new NotFoundException("Team not found"));
        UUID seasonId = assignment.getKind() == TeamManagerKind.SEASON
                ? assignment.getSeasonId()
                : leagueSeasonRepository.findById(assignment.getLeagueSeasonId()).map(LeagueSeason::getSeasonId)
                        .orElseThrow(() -> new NotFoundException("Team not found"));
        Season season = seasonRepository.findById(seasonId).orElse(null);

        List<TeamSquadMember> members = teamSquadRepository.findByTeamIdAndSeasonId(teamId, seasonId);
        Map<UUID, PlayerProfile> profiles = profilesById(members.stream().map(TeamSquadMember::getPlayerProfileId).toList());
        Map<UUID, Person> people = peopleOf(profiles.values());
        LocalDate today = LocalDate.now();
        List<TeamManagerPlayerDto> players = new ArrayList<>();
        for (TeamSquadMember member : members) {
            PlayerProfile profile = profiles.get(member.getPlayerProfileId());
            Person person = profile == null ? null : people.get(profile.getPersonId());
            if (profile == null || person == null || !profile.isActive()) {
                continue;
            }
            Integer shirt = member.getJerseyNumber() != null ? member.getJerseyNumber() : profile.getJerseyNumber();
            players.add(new TeamManagerPlayerDto(
                    person.getFirstName(), person.getLastName(), shirt, null, member.isCaptain(), profile.isWicketKeeper(),
                    false, null, TeamManagerContacts.of(profile, person, today)));
        }
        players.sort(Comparator
                .comparing((TeamManagerPlayerDto p) -> lower(p.lastName()))
                .thenComparing(p -> lower(p.firstName())));

        List<TeamManagerPlayingConditionsDto> conditions = squadConditions(team, seasonId, season);
        int contactCount = players.stream().mapToInt(p -> p.contacts().size()).sum();
        log.info("Team manager squad read: assignment={} team={} season={} players={} contacts={}",
                assignment.getId(), teamId, seasonId, players.size(), contactCount);
        return new TeamManagerSquadDto(
                teamId, new MyMatchTeamDto(team.getName(), team.getLogoUrl()),
                season == null ? null : new MyMatchRefDto(season.getId(), season.getLabel()),
                assignment.getKind(), players, TeamManagerNotes.fromStored(assignment.getNotes()), conditions);
    }

    // ----------------------------------------------------------- list helpers

    private Map<UUID, LeagueSeason> leagueSeasonsOf(List<TeamManagerAccess.Held> held) {
        Set<UUID> ids = held.stream().map(h -> h.assignment().getLeagueSeasonId()).filter(id -> id != null)
                .collect(Collectors.toSet());
        return ids.isEmpty() ? Map.of()
                : leagueSeasonRepository.findAllById(ids).stream().collect(Collectors.toMap(LeagueSeason::getId, ls -> ls));
    }

    /** The matches any held assignment could cover: the MATCH ones by id, and a season's worth for the standing ones. */
    private Map<UUID, Match> candidateMatches(
            List<TeamManagerAccess.Held> held, Map<UUID, LeagueSeason> leagueSeasons, Instant now) {
        Map<UUID, Match> out = new LinkedHashMap<>();
        Set<UUID> matchIds = new HashSet<>();
        Set<UUID> seasonIds = new HashSet<>();
        Set<UUID> teamIds = new HashSet<>();
        for (TeamManagerAccess.Held h : held) {
            TeamManagerAssignment a = h.assignment();
            switch (a.getKind()) {
                case MATCH -> matchIds.add(a.getMatchId());
                case SEASON -> {
                    seasonIds.add(a.getSeasonId());
                    teamIds.add(a.getTeamId());
                }
                default -> {
                    LeagueSeason ls = leagueSeasons.get(a.getLeagueSeasonId());
                    if (ls != null) {
                        seasonIds.add(ls.getSeasonId());
                        teamIds.add(a.getTeamId());
                    }
                }
            }
        }
        if (!matchIds.isEmpty()) {
            matchRepository.findAllById(matchIds).forEach(m -> out.put(m.getId(), m));
        }
        if (!seasonIds.isEmpty()) {
            Instant from = now.minus(Duration.ofHours(MAX_ACCESS_HOURS));
            matchRepository.findActiveForTeamsInSeasonsFrom(seasonIds, teamIds, from, PageRequest.of(0, STANDING_READ))
                    .forEach(m -> out.putIfAbsent(m.getId(), m));
        }
        return out;
    }

    /**
     * Whether this held assignment puts this match on the list. A MATCH assignment is already inside its window (it is active).
     * A standing one lists every upcoming match of its scope and the recent ones that began within the club's hours.
     */
    private boolean inWindowForList(
            TeamManagerAccess.Held h, Match m, Instant now, Map<UUID, Integer> hoursByClub,
            Map<UUID, LeagueSeason> leagueSeasons) {
        TeamManagerAssignment a = h.assignment();
        if (!a.getClubId().equals(m.getClubId()) || !TeamManagerAccess.covers(
                a, m.getId(), m.getHomeTeamId(), m.getAwayTeamId(), m.getSeasonId(), m.getLeagueId(), leagueSeasons)) {
            return false;
        }
        if (a.getKind() == TeamManagerKind.MATCH) {
            return true;
        }
        int hours = hoursByClub.getOrDefault(a.getClubId(), DEFAULT_ACCESS_HOURS);
        return m.isActive() && !m.getMatchDate().isBefore(now.minus(Duration.ofHours(hours)));
    }

    private Map<UUID, Integer> hoursByClub(List<TeamManagerAccess.Held> held) {
        Map<UUID, Integer> hours = new HashMap<>();
        for (UUID clubId : held.stream().map(h -> h.assignment().getClubId()).collect(Collectors.toSet())) {
            hours.put(clubId, clubProfileRepository.findById(clubId)
                    .map(ClubProfile::getTeamManagerAccessHours).orElse(DEFAULT_ACCESS_HOURS));
        }
        return hours;
    }

    private Map<UUID, Team> teamsOf(Collection<Match> matches) {
        Set<UUID> ids = new HashSet<>();
        for (Match m : matches) {
            if (m.getHomeTeamId() != null) {
                ids.add(m.getHomeTeamId());
            }
            if (m.getAwayTeamId() != null) {
                ids.add(m.getAwayTeamId());
            }
        }
        return teamRepository.findAllById(ids).stream().collect(Collectors.toMap(Team::getId, Function.identity()));
    }

    private Map<UUID, League> leaguesOf(Collection<Match> matches) {
        Set<UUID> ids = matches.stream().map(Match::getLeagueId).filter(id -> id != null).collect(Collectors.toSet());
        return ids.isEmpty() ? Map.of()
                : leagueRepository.findAllById(ids).stream().collect(Collectors.toMap(League::getId, Function.identity()));
    }

    private static MatchPhase phaseOf(Match m, boolean hasPublishedResult, Instant now) {
        Instant start = MatchPhase.startOf(ServerClock.localDate(m.getMatchDate()), ServerClock.localTime(m.getMatchDate()));
        return MatchPhase.of(m.isActive(), hasPublishedResult, start, now);
    }

    private static String sideKey(UUID matchId, UUID teamId) {
        return matchId + "|" + teamId;
    }

    // ---------------------------------------------------------- match helpers

    /** The line-up, captain and keeper of one side, built in one place. */
    private record Lineup(List<TeamManagerPlayerDto> players, TeamManagerPlayerDto captain, TeamManagerPlayerDto keeper) {}

    /** The XI in batting order (positionless after the positioned), then the twelfth man; empty with no saved side. */
    private Lineup buildLineup(Match m, UUID teamId, MatchSide side) {
        if (side == null) {
            return new Lineup(List.of(), null, null);
        }
        List<MatchSidePlayer> rows = new ArrayList<>(sidePlayerRepository.findByMatchSideIdOrderByBattingOrderAsc(side.getId()));
        rows.sort(Comparator.comparing(MatchSidePlayer::getBattingOrder, Comparator.nullsLast(Comparator.naturalOrder())));
        UUID twelfth = side.getTwelfthManPlayerId();

        Set<UUID> profileIds = new HashSet<>();
        rows.forEach(r -> profileIds.add(r.getPlayerProfileId()));
        if (twelfth != null) {
            profileIds.add(twelfth);
        }
        if (side.getCaptainPlayerId() != null) {
            profileIds.add(side.getCaptainPlayerId());
        }
        if (side.getWicketKeeperPlayerId() != null) {
            profileIds.add(side.getWicketKeeperPlayerId());
        }
        Map<UUID, PlayerProfile> profiles = profilesById(profileIds);
        Map<UUID, Person> people = peopleOf(profiles.values());
        Map<UUID, Integer> matchShirts = new HashMap<>();
        for (MatchSquadMember member : matchSquadRepository.findByMatchIdAndTeamId(m.getId(), teamId)) {
            if (member.getJerseyNumber() != null) {
                matchShirts.put(member.getPlayerProfileId(), member.getJerseyNumber());
            }
        }
        Map<UUID, Integer> seasonShirts = new HashMap<>();
        for (TeamSquadMember member : teamSquadRepository.findByTeamIdAndSeasonId(teamId, m.getSeasonId())) {
            if (member.getJerseyNumber() != null) {
                seasonShirts.put(member.getPlayerProfileId(), member.getJerseyNumber());
            }
        }
        LocalDate today = LocalDate.now();
        Function<MatchSidePlayer, TeamManagerPlayerDto> toPlayer = row -> playerDto(
                row.getPlayerProfileId(), row.getBattingOrder(), row.getRole(), false, side, profiles, people,
                matchShirts, seasonShirts, today);

        List<TeamManagerPlayerDto> players = new ArrayList<>();
        Set<UUID> listed = new HashSet<>();
        for (MatchSidePlayer row : rows) {
            if (listed.add(row.getPlayerProfileId())) {
                TeamManagerPlayerDto dto = toPlayer.apply(row);
                if (dto != null) {
                    players.add(dto);
                }
            }
        }
        if (twelfth != null && listed.add(twelfth)) {
            TeamManagerPlayerDto dto = playerDto(twelfth, null, null, true, side, profiles, people, matchShirts,
                    seasonShirts, today);
            if (dto != null) {
                players.add(dto);
            }
        }
        TeamManagerPlayerDto captain = side.getCaptainPlayerId() == null ? null
                : playerDto(side.getCaptainPlayerId(), battingOrderOf(rows, side.getCaptainPlayerId()), null,
                        side.getCaptainPlayerId().equals(twelfth), side, profiles, people, matchShirts, seasonShirts, today);
        TeamManagerPlayerDto keeper = side.getWicketKeeperPlayerId() == null ? null
                : playerDto(side.getWicketKeeperPlayerId(), battingOrderOf(rows, side.getWicketKeeperPlayerId()), null,
                        side.getWicketKeeperPlayerId().equals(twelfth), side, profiles, people, matchShirts, seasonShirts,
                        today);
        return new Lineup(players, captain, keeper);
    }

    private static Integer battingOrderOf(List<MatchSidePlayer> rows, UUID profileId) {
        return rows.stream().filter(r -> r.getPlayerProfileId().equals(profileId)).map(MatchSidePlayer::getBattingOrder)
                .findFirst().orElse(null);
    }

    /** One player with the full name, the shirt (match, then season, then standing number) and the rule 8 contacts. */
    private static TeamManagerPlayerDto playerDto(
            UUID profileId, Integer battingPosition, PlayingRole role, boolean twelfth, MatchSide side,
            Map<UUID, PlayerProfile> profiles, Map<UUID, Person> people, Map<UUID, Integer> matchShirts,
            Map<UUID, Integer> seasonShirts, LocalDate today) {
        PlayerProfile profile = profiles.get(profileId);
        Person person = profile == null ? null : people.get(profile.getPersonId());
        if (profile == null || person == null) {
            return null;
        }
        Integer shirt = Optional.ofNullable(matchShirts.get(profileId))
                .or(() -> Optional.ofNullable(seasonShirts.get(profileId)))
                .orElse(profile.getJerseyNumber());
        List<TeamManagerContactDto> contacts = TeamManagerContacts.of(profile, person, today);
        return new TeamManagerPlayerDto(
                person.getFirstName(), person.getLastName(), shirt, battingPosition,
                profileId.equals(side.getCaptainPlayerId()), profileId.equals(side.getWicketKeeperPlayerId()), twelfth,
                role, contacts);
    }

    private Map<UUID, PlayerProfile> profilesById(Collection<UUID> ids) {
        return ids.isEmpty() ? Map.of()
                : profileRepository.findAllById(ids).stream().collect(Collectors.toMap(PlayerProfile::getId, Function.identity()));
    }

    private Map<UUID, Person> peopleOf(Collection<PlayerProfile> profiles) {
        Set<UUID> ids = profiles.stream().map(PlayerProfile::getPersonId).collect(Collectors.toSet());
        return ids.isEmpty() ? Map.of()
                : personRepository.findAllById(ids).stream().collect(Collectors.toMap(Person::getId, Function.identity()));
    }

    // ------------------------------------------------------ playing conditions

    /** One league and season's conditions; the league is null for a friendly, the conditions null when none are saved. */
    private TeamManagerPlayingConditionsDto conditionsFor(League league, UUID seasonId, String seasonLabel) {
        if (league == null) {
            return new TeamManagerPlayingConditionsDto(null, seasonLabel, null, null);
        }
        Optional<LeaguePlayingConditions> found = conditionsRepository.findByLeagueIdAndSeasonId(league.getId(), seasonId);
        return new TeamManagerPlayingConditionsDto(
                league.getName(), seasonLabel, found.map(LeaguePlayingConditions::getUploadedAt).orElse(null),
                found.map(leagueMapper::toConditions).orElse(null));
    }

    /** One card per league the team plays in that season, by league name; the conditions null where none are saved. */
    private List<TeamManagerPlayingConditionsDto> squadConditions(Team team, UUID seasonId, Season season) {
        Set<UUID> leagueIds = affiliationRepository.findByTeamIdIn(List.of(team.getId())).stream()
                .filter(a -> seasonId.equals(a.getSeasonId()))
                .map(LeagueAffiliation::getLeagueId)
                .collect(Collectors.toSet());
        if (leagueIds.isEmpty()) {
            return List.of();
        }
        Map<UUID, LeaguePlayingConditions> saved = conditionsRepository
                .findByLeagueIdInAndSeasonIdIn(leagueIds, List.of(seasonId)).stream()
                .collect(Collectors.toMap(LeaguePlayingConditions::getLeagueId, c -> c, (a, b) -> a));
        String seasonLabel = season == null ? null : season.getLabel();
        return leagueRepository.findAllById(leagueIds).stream()
                .filter(l -> team.getClubId().equals(l.getClubId()))
                .sorted(Comparator.comparing(l -> lower(l.getName())))
                .map(l -> {
                    LeaguePlayingConditions c = saved.get(l.getId());
                    return new TeamManagerPlayingConditionsDto(
                            l.getName(), seasonLabel, c == null ? null : c.getUploadedAt(),
                            c == null ? null : leagueMapper.toConditions(c));
                })
                .toList();
    }

    private static String lower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }
}
