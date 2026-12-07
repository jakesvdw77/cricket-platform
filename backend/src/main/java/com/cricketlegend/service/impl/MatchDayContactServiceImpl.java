package com.cricketlegend.service.impl;

import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.dto.MatchDayContactNumberDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.MatchSidePlayerRepository;
import com.cricketlegend.repository.MatchSideRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import com.cricketlegend.service.MatchDayContactService;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MatchDayContacts;
import com.cricketlegend.service.support.MyPlayerAccess;
import com.cricketlegend.service.support.PlayerArea;
import com.cricketlegend.service.support.ServerClock;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/172. The visibility rule lives in {@link MatchDayContacts}, shared with the match detail. The audit line
 * carries ids only, never the number.
 */
@Service
class MatchDayContactServiceImpl implements MatchDayContactService {

    private static final Logger log = LoggerFactory.getLogger(MatchDayContactServiceImpl.class);

    private final MyPlayerAccess access;
    private final MatchRepository matchRepository;
    private final TeamSquadMemberRepository squadRepository;
    private final MatchSideRepository sideRepository;
    private final MatchSidePlayerRepository sidePlayerRepository;
    private final MatchDayContacts matchDayContacts;

    MatchDayContactServiceImpl(
            MyPlayerAccess access,
            MatchRepository matchRepository,
            TeamSquadMemberRepository squadRepository,
            MatchSideRepository sideRepository,
            MatchSidePlayerRepository sidePlayerRepository,
            MatchDayContacts matchDayContacts) {
        this.access = access;
        this.matchRepository = matchRepository;
        this.squadRepository = squadRepository;
        this.sideRepository = sideRepository;
        this.sidePlayerRepository = sidePlayerRepository;
        this.matchDayContacts = matchDayContacts;
    }

    @Override
    @Transactional(readOnly = true)
    public MatchDayContactNumberDto get(Authentication authentication, String playerKey, UUID matchId, UUID managerId) {
        HeldPlayer held = access.resolve(authentication, playerKey, PlayerArea.SCHEDULE);
        UUID clubId = held.profile().getClubId();
        Match m = matchRepository.findById(matchId).filter(x -> clubId.equals(x.getClubId())).orElseThrow(MatchDayContactServiceImpl::notFound);
        Set<UUID> myTeams = new HashSet<>();
        for (TeamSquadMember row : squadRepository.findByPlayerProfileId(held.profile().getId())) {
            if (m.getSeasonId().equals(row.getSeasonId())) {
                myTeams.add(row.getTeamId());
            }
        }
        List<MatchSide> sides = sideRepository.findByMatchIdIn(List.of(m.getId()));
        Map<UUID, List<MatchSidePlayer>> players = sides.isEmpty() ? Map.of()
                : sidePlayerRepository.findByMatchSideIdIn(sides.stream().map(MatchSide::getId).toList()).stream()
                        .collect(Collectors.groupingBy(MatchSidePlayer::getMatchSideId));
        Person manager = matchDayContacts.offers(held, m, myTeams, sides, players, ServerClock.now()).stream()
                .map(MatchDayContacts.Offer::manager)
                .filter(p -> p.getId().equals(managerId))
                .findFirst()
                .orElseThrow(MatchDayContactServiceImpl::notFound);
        log.info("Match-day contact read: caller={} player={} match={} manager={}",
                held.caller().getId(), held.profile().getId(), m.getId(), manager.getId());
        return new MatchDayContactNumberDto(manager.getFirstName(), manager.getPhone().trim());
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Contact not found");
    }
}
