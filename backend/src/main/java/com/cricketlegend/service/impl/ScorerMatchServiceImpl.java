package com.cricketlegend.service.impl;

import com.cricketlegend.domain.League;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MyMatchStatus;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Team;
import com.cricketlegend.dto.MatchResultDto;
import com.cricketlegend.dto.MyFieldDto;
import com.cricketlegend.dto.MyMatchRefDto;
import com.cricketlegend.dto.MyMatchTeamDto;
import com.cricketlegend.dto.ScorerMatchDto;
import com.cricketlegend.dto.ScorerMatchSummaryDto;
import com.cricketlegend.dto.ScorerPlayerDto;
import com.cricketlegend.dto.ScorerSideDto;
import com.cricketlegend.dto.TeamManagerPlayingConditionsDto;
import com.cricketlegend.dto.UpdateScorerLinksRequest;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.MatchSideRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.MyFieldService;
import com.cricketlegend.service.ResultService;
import com.cricketlegend.service.ScorerMatchService;
import com.cricketlegend.service.support.HttpsLink;
import com.cricketlegend.service.support.LeagueSide;
import com.cricketlegend.service.support.PlayingConditionsReader;
import com.cricketlegend.service.support.ScorerAccess;
import com.cricketlegend.service.support.ServerClock;
import com.cricketlegend.service.support.SideLineupLoader;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165 (Match Scorer view). Authorised only by {@link ScorerAccess}; the club and the match always come from the
 * caller's own assignment, never from the request. A side's line-up is read only when the side is announced (rule 14) and is
 * always in batting order whatever the side's show-batting-order setting says. The lineup is read through
 * {@link SideLineupLoader}, which never builds contacts, and mapped to {@link ScorerPlayerDto}, which has no contact, plan or notes
 * field at all (rule 6). The response is built by hand in {@code build*} style, like the other {@code My*} read services, and uses
 * {@link ServerClock} for the time. Logs carry ids and counts only.
 */
@Service
class ScorerMatchServiceImpl implements ScorerMatchService {

    private static final Logger log = LoggerFactory.getLogger(ScorerMatchServiceImpl.class);

    private final ScorerAccess access;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final LeagueRepository leagueRepository;
    private final SeasonRepository seasonRepository;
    private final MatchSideRepository sideRepository;
    private final SideLineupLoader lineupLoader;
    private final PlayingConditionsReader conditionsReader;
    private final ResultService resultService;
    private final MyFieldService fieldService;

    ScorerMatchServiceImpl(
            ScorerAccess access,
            MatchRepository matchRepository,
            TeamRepository teamRepository,
            LeagueRepository leagueRepository,
            SeasonRepository seasonRepository,
            MatchSideRepository sideRepository,
            SideLineupLoader lineupLoader,
            PlayingConditionsReader conditionsReader,
            ResultService resultService,
            MyFieldService fieldService) {
        this.access = access;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.leagueRepository = leagueRepository;
        this.seasonRepository = seasonRepository;
        this.sideRepository = sideRepository;
        this.lineupLoader = lineupLoader;
        this.conditionsReader = conditionsReader;
        this.resultService = resultService;
        this.fieldService = fieldService;
    }

    // ------------------------------------------------------------------ list

    @Override
    @Transactional(readOnly = true)
    public List<ScorerMatchSummaryDto> matches(Authentication authentication) {
        List<ScorerAccess.Held> held = access.activeAssignments(authentication);
        if (held.isEmpty()) {
            return List.of();
        }
        Instant now = ServerClock.now();
        Map<UUID, ScorerAccess.Held> heldByMatch = new HashMap<>();
        held.forEach(h -> heldByMatch.putIfAbsent(h.assignment().getMatchId(), h));
        List<Match> matches = matchRepository.findAllById(heldByMatch.keySet());
        if (matches.isEmpty()) {
            return List.of();
        }
        Map<UUID, MatchResultDto> published = new HashMap<>();
        matches.stream().collect(Collectors.groupingBy(Match::getClubId)).forEach((clubId, inClub) ->
                published.putAll(resultService.publishedResults(clubId, inClub.stream().map(Match::getId).toList())));
        Map<UUID, Team> teams = teamsOf(matches);
        Map<UUID, League> leagues = leaguesOf(matches);

        List<ScorerMatchSummaryDto> rows = new ArrayList<>();
        for (Match m : matches) {
            MatchPhase phase = TeamManagerMatchServiceImpl.phaseOf(m, published.containsKey(m.getId()), now);
            LeagueSide home = MyLeagueServiceImpl.side(m.getHomeTeamId(), m.getHomeTeamName(), m.getHomeTeamLogoUrl(), teams, "Home team");
            LeagueSide away = MyLeagueServiceImpl.side(m.getAwayTeamId(), m.getAwayTeamName(), m.getAwayTeamLogoUrl(), teams, "Away team");
            League league = m.getLeagueId() == null ? null : leagues.get(m.getLeagueId());
            rows.add(new ScorerMatchSummaryDto(
                    m.getId(), ServerClock.localDate(m.getMatchDate()), ServerClock.localTime(m.getMatchDate()), phase,
                    new MyMatchTeamDto(home.name(), home.logoUrl()), new MyMatchTeamDto(away.name(), away.logoUrl()),
                    league == null ? null : league.getName(), MyLeagueServiceImpl.blankToNull(m.getVenue()),
                    heldByMatch.get(m.getId()).activeUntil()));
        }
        Comparator<ScorerMatchSummaryDto> bySoonest = Comparator
                .comparing(ScorerMatchSummaryDto::date)
                .thenComparing(r -> r.time() == null ? MatchPhase.DEFAULT_START : r.time());
        List<ScorerMatchSummaryDto> ordered = new ArrayList<>(
                rows.stream().filter(r -> r.phase() != MatchPhase.RECENT).sorted(bySoonest).toList());
        ordered.addAll(rows.stream().filter(r -> r.phase() == MatchPhase.RECENT).sorted(bySoonest.reversed()).toList());
        log.info("Scorer matches read: matches={}", ordered.size());
        return ordered;
    }

    // ----------------------------------------------------------------- match

    @Override
    @Transactional(readOnly = true)
    public ScorerMatchDto match(Authentication authentication, UUID matchId) {
        ScorerAccess.Held held = access.requireForMatch(authentication, matchId);
        Match m = matchRepository.findById(matchId).orElseThrow(() -> new NotFoundException("Match not found"));
        UUID clubId = m.getClubId();
        Instant now = ServerClock.now();

        Map<UUID, Team> teams = teamsOf(List.of(m));
        League league = m.getLeagueId() == null ? null : leagueRepository.findById(m.getLeagueId()).orElse(null);
        Season season = seasonRepository.findById(m.getSeasonId()).orElse(null);
        MatchResultDto published = resultService.publishedResults(clubId, List.of(m.getId())).get(m.getId());
        MatchPhase phase = TeamManagerMatchServiceImpl.phaseOf(m, published != null, now);
        MyMatchStatus status = published != null ? MyMatchStatus.PLAYED
                : !m.isActive() ? MyMatchStatus.CANCELLED : MyMatchStatus.UPCOMING;
        MyFieldDto field = m.getPlayingAreaId() == null ? null
                : fieldService.describe(clubId, Set.of(m.getPlayingAreaId())).stream().findFirst().orElse(null);

        List<ScorerSideDto> sides = new ArrayList<>();
        sides.add(sideOf(m, clubId, m.getHomeTeamId(), MyLeagueServiceImpl.side(
                m.getHomeTeamId(), m.getHomeTeamName(), m.getHomeTeamLogoUrl(), teams, "Home team"), true, teams));
        sides.add(sideOf(m, clubId, m.getAwayTeamId(), MyLeagueServiceImpl.side(
                m.getAwayTeamId(), m.getAwayTeamName(), m.getAwayTeamLogoUrl(), teams, "Away team"), false, teams));
        // the club's own side(s) first; the sort is stable, so a derby keeps home before away
        sides.sort(Comparator.comparing((ScorerSideDto s) -> !s.lineupOnRecord()));

        TeamManagerPlayingConditionsDto conditions = conditionsReader.conditionsFor(
                league, m.getSeasonId(), season == null ? null : season.getLabel());
        int players = sides.stream().mapToInt(s -> s.lineup().size()).sum();
        log.info("Scorer match read: assignment={} match={} sides={} players={}",
                held.assignment().getId(), m.getId(), sides.size(), players);

        return new ScorerMatchDto(
                m.getId(), ServerClock.localDate(m.getMatchDate()), ServerClock.localTime(m.getMatchDate()),
                phase, status, MyLeagueServiceImpl.blankToNull(m.getVenue()),
                field == null ? null : field.name(),
                field == null ? null : field.latitude(), field == null ? null : field.longitude(),
                field == null ? null : field.accessLatitude(), field == null ? null : field.accessLongitude(),
                field == null ? null : field.accessNote(),
                league == null ? null : new MyMatchRefDto(league.getId(), league.getName()),
                season == null ? null : new MyMatchRefDto(season.getId(), season.getLabel()),
                sides, conditions,
                HttpsLink.parse(m.getScoringUrl()) == null ? null : m.getScoringUrl().trim(),
                HttpsLink.parse(m.getStreamingUrl()) == null ? null : m.getStreamingUrl().trim(),
                held.activeUntil());
    }

    /**
     * One side. The club holds a line-up only for its own teams (rule 5, Open question 1); an own team's line-up is read only when
     * the side is announced (rule 14), otherwise it is empty, so no name, number or marker can be recovered from the response.
     */
    private ScorerSideDto sideOf(Match m, UUID clubId, UUID teamId, LeagueSide named, boolean home, Map<UUID, Team> teams) {
        Team team = teamId == null ? null : teams.get(teamId);
        boolean own = team != null && clubId.equals(team.getClubId());
        MatchSide side = own ? sideRepository.findByMatchIdAndTeamId(m.getId(), teamId).orElse(null) : null;
        boolean announced = side != null && side.isAnnounced();
        List<ScorerPlayerDto> lineup = announced
                ? lineupLoader.load(m, teamId, side).players().stream().map(ScorerMatchServiceImpl::playerDto).toList()
                : List.of();
        return new ScorerSideDto(named.name(), named.logoUrl(), home, announced, own, lineup);
    }

    private static ScorerPlayerDto playerDto(SideLineupLoader.LoadedPlayer p) {
        return new ScorerPlayerDto(
                p.battingPosition(), LinkRequestMapper.fullName(p.person()), p.shirt(), p.captain(), p.keeper(), p.twelfth());
    }

    // ----------------------------------------------------------------- links

    @Override
    @Transactional
    public ScorerMatchDto updateLinks(Authentication authentication, UUID matchId, UpdateScorerLinksRequest request) {
        ScorerAccess.Held held = access.requireForMatch(authentication, matchId);
        Match m = matchRepository.findById(matchId).orElseThrow(() -> new NotFoundException("Match not found"));
        String scoring = HttpsLink.validateForWrite(request.scoringUrl(), "scoringUrl");
        String streaming = HttpsLink.validateForWrite(request.streamingUrl(), "streamingUrl"); // both checked before either is set
        m.setScoringUrl(scoring);
        m.setStreamingUrl(streaming);
        matchRepository.save(m);
        log.info("Scorer links updated: assignment={} match={} scoring={} streaming={}", held.assignment().getId(), matchId,
                scoring != null, streaming != null);
        return match(authentication, matchId);
    }

    // --------------------------------------------------------------- helpers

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
}
