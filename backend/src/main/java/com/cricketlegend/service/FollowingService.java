package com.cricketlegend.service;

import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.dto.MyResultDto;
import com.cricketlegend.dto.MyResultFiltersDto;
import com.cricketlegend.dto.MyResultListDto;
import com.cricketlegend.dto.MyResultSummaryDto;
import com.cricketlegend.dto.MyStatsDto;
import com.cricketlegend.dto.MyStatsInningsPageDto;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/171: what a follower sees of a followed player, statistics and results only. Authorised only by {@code
 * FollowerAccess} (a follow that is not the caller's own active one: 404; suspended: 403), which runs before any validation.
 * The figures and rows are those of {@link MyStatsService} and {@link MyResultService}, called, not copied; nothing here carries
 * a contact, medical, date of birth or note field. {@code clubId} (optional) picks one of the player's clubs, else the first by
 * club name; a club the player is not registered at is a 404.
 */
public interface FollowingService {

    List<FollowingPlayerDto> list(Authentication authentication);

    MyStatsDto stats(
            Authentication authentication,
            UUID linkId,
            UUID clubId,
            UUID seasonId,
            UUID leagueId,
            UUID teamId,
            String competition);

    MyStatsInningsPageDto statsInnings(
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
            Integer size);

    MyResultListDto results(
            Authentication authentication,
            UUID linkId,
            UUID clubId,
            UUID seasonId,
            UUID teamId,
            UUID leagueId,
            String competition,
            Integer page,
            Integer size);

    MyResultSummaryDto resultsSummary(
            Authentication authentication,
            UUID linkId,
            UUID clubId,
            UUID seasonId,
            UUID teamId,
            UUID leagueId,
            String competition);

    MyResultFiltersDto resultsFilters(Authentication authentication, UUID linkId, UUID clubId);

    MyResultDto result(Authentication authentication, UUID linkId, UUID clubId, UUID matchId);

    /** The follower stops following: the link ends (REVOKED) and the player disappears from the list. */
    void leave(Authentication authentication, UUID linkId);
}
