package com.cricketlegend.service.impl;

import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.FollowingClubDto;
import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.dto.MyResultDto;
import com.cricketlegend.dto.MyResultFiltersDto;
import com.cricketlegend.dto.MyResultListDto;
import com.cricketlegend.dto.MyResultSummaryDto;
import com.cricketlegend.dto.MyStatsDto;
import com.cricketlegend.dto.MyStatsInningsPageDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.service.FollowingService;
import com.cricketlegend.service.MyResultService;
import com.cricketlegend.service.MyStatsService;
import com.cricketlegend.service.support.FollowedClubs;
import com.cricketlegend.service.support.FollowerAccess;
import com.cricketlegend.service.support.FollowerAccess.Followed;
import com.cricketlegend.service.support.HeldPlayer;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class FollowingServiceImpl implements FollowingService {

    private static final Logger log = LoggerFactory.getLogger(FollowingServiceImpl.class);

    private final FollowerAccess access;
    private final FollowedClubs followedClubs;
    private final PersonLinkRepository personLinkRepository;
    private final MyStatsService statsService;
    private final MyResultService resultService;

    FollowingServiceImpl(
            FollowerAccess access,
            FollowedClubs followedClubs,
            PersonLinkRepository personLinkRepository,
            MyStatsService statsService,
            MyResultService resultService) {
        this.access = access;
        this.followedClubs = followedClubs;
        this.personLinkRepository = personLinkRepository;
        this.statsService = statsService;
        this.resultService = resultService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<FollowingPlayerDto> list(Authentication authentication) {
        List<Followed> followed = access.list(authentication);
        Map<UUID, List<FollowingClubDto>> clubs =
                followedClubs.byPlayer(followed.stream().flatMap(f -> f.profiles().stream()).toList());
        return followed.stream()
                .map(f -> new FollowingPlayerDto(
                        f.link().getId(),
                        f.subject().getFirstName(),
                        f.subject().getLastName(),
                        clubs.getOrDefault(f.subject().getId(), List.of())))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MyStatsDto stats(
            Authentication authentication, UUID linkId, UUID clubId, UUID seasonId, UUID leagueId, UUID teamId, String competition) {
        return statsService.get(held(authentication, linkId, clubId), seasonId, leagueId, teamId, competition);
    }

    @Override
    @Transactional(readOnly = true)
    public MyStatsInningsPageDto statsInnings(
            Authentication authentication,
            UUID linkId,
            UUID clubId,
            String kind,
            String filter,
            UUID seasonId,
            UUID leagueId,
            UUID teamId,
            String competition,
            Integer page,
            Integer size) {
        return statsService.innings(
                held(authentication, linkId, clubId), kind, filter, seasonId, leagueId, teamId, competition, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public MyResultListDto results(
            Authentication authentication,
            UUID linkId,
            UUID clubId,
            UUID seasonId,
            UUID teamId,
            UUID leagueId,
            String competition,
            Integer page,
            Integer size) {
        return resultService.list(held(authentication, linkId, clubId), seasonId, teamId, leagueId, competition, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public MyResultSummaryDto resultsSummary(
            Authentication authentication, UUID linkId, UUID clubId, UUID seasonId, UUID teamId, UUID leagueId, String competition) {
        return resultService.summary(held(authentication, linkId, clubId), seasonId, teamId, leagueId, competition);
    }

    @Override
    @Transactional(readOnly = true)
    public MyResultFiltersDto resultsFilters(Authentication authentication, UUID linkId, UUID clubId) {
        return resultService.filters(held(authentication, linkId, clubId));
    }

    @Override
    @Transactional(readOnly = true)
    public MyResultDto result(Authentication authentication, UUID linkId, UUID clubId, UUID matchId) {
        return resultService.get(held(authentication, linkId, clubId), matchId);
    }

    @Override
    @Transactional
    public void leave(Authentication authentication, UUID linkId) {
        Followed followed = access.resolve(authentication, linkId);
        PersonLink link = followed.link();
        link.setStatus(PersonLinkStatus.REVOKED);
        link.setRevokedAt(Instant.now());
        link.setRevokedByPersonId(followed.caller().getId());
        personLinkRepository.save(link);
        log.info("Follow ended by the follower: actor={} link={} subject={}",
                followed.caller().getId(), link.getId(), link.getSubjectPersonId());
    }

    /** The followed player's record at the chosen club (else the first club by name); 404 when the player has none there. */
    private HeldPlayer held(Authentication authentication, UUID linkId, UUID clubId) {
        Followed followed = access.resolve(authentication, linkId);
        PlayerProfile profile = followedClubs.orderedProfiles(followed.profiles()).stream()
                .filter(p -> clubId == null || clubId.equals(p.getClubId()))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Not found"));
        return followed.held(profile);
    }
}
