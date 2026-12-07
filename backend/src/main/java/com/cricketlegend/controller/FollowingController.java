package com.cricketlegend.controller;

import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.dto.MyResultDto;
import com.cricketlegend.dto.MyResultFiltersDto;
import com.cricketlegend.dto.MyResultListDto;
import com.cricketlegend.dto.MyResultSummaryDto;
import com.cricketlegend.dto.MyStatsDto;
import com.cricketlegend.dto.MyStatsInningsPageDto;
import com.cricketlegend.service.FollowingService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/171, a follower's view of a player: statistics and results only, in its own tree so that no {@code
 * /api/v1/me/players/**} route can ever resolve a follower. Like the other {@code /api/v1/me/**} controllers it carries no
 * annotation: the URL is "authenticated" and the real authorisation is the caller's own active follow ({@code FollowerAccess}),
 * decided in the service from the session. Every response is {@code Cache-Control: private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me/following")
class FollowingController {

    private final FollowingService followingService;

    FollowingController(FollowingService followingService) {
        this.followingService = followingService;
    }

    @GetMapping
    ResponseEntity<List<FollowingPlayerDto>> list(Authentication authentication) {
        return noStore(followingService.list(authentication));
    }

    @GetMapping("/{linkId}/stats")
    ResponseEntity<MyStatsDto> stats(
            Authentication authentication,
            @PathVariable UUID linkId,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) UUID seasonId,
            @RequestParam(required = false) UUID leagueId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) String competition) {
        return noStore(followingService.stats(authentication, linkId, clubId, seasonId, leagueId, teamId, competition));
    }

    @GetMapping("/{linkId}/stats/innings")
    ResponseEntity<MyStatsInningsPageDto> statsInnings(
            Authentication authentication,
            @PathVariable UUID linkId,
            @RequestParam(required = false) UUID clubId,
            @RequestParam String kind,
            @RequestParam(required = false) String filter,
            @RequestParam(required = false) UUID seasonId,
            @RequestParam(required = false) UUID leagueId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) String competition,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return noStore(followingService.statsInnings(
                authentication, linkId, clubId, kind, filter, seasonId, leagueId, teamId, competition, page, size));
    }

    @GetMapping("/{linkId}/results")
    ResponseEntity<MyResultListDto> results(
            Authentication authentication,
            @PathVariable UUID linkId,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) UUID seasonId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) UUID leagueId,
            @RequestParam(required = false) String competition,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return noStore(followingService.results(
                authentication, linkId, clubId, seasonId, teamId, leagueId, competition, page, size));
    }

    @GetMapping("/{linkId}/results/summary")
    ResponseEntity<MyResultSummaryDto> resultsSummary(
            Authentication authentication,
            @PathVariable UUID linkId,
            @RequestParam(required = false) UUID clubId,
            @RequestParam(required = false) UUID seasonId,
            @RequestParam(required = false) UUID teamId,
            @RequestParam(required = false) UUID leagueId,
            @RequestParam(required = false) String competition) {
        return noStore(followingService.resultsSummary(authentication, linkId, clubId, seasonId, teamId, leagueId, competition));
    }

    @GetMapping("/{linkId}/results/filters")
    ResponseEntity<MyResultFiltersDto> resultsFilters(
            Authentication authentication, @PathVariable UUID linkId, @RequestParam(required = false) UUID clubId) {
        return noStore(followingService.resultsFilters(authentication, linkId, clubId));
    }

    @GetMapping("/{linkId}/results/{matchId}")
    ResponseEntity<MyResultDto> result(
            Authentication authentication,
            @PathVariable UUID linkId,
            @PathVariable UUID matchId,
            @RequestParam(required = false) UUID clubId) {
        return noStore(followingService.result(authentication, linkId, clubId, matchId));
    }

    /** The follower stops following. */
    @DeleteMapping("/{linkId}")
    ResponseEntity<Void> leave(Authentication authentication, @PathVariable UUID linkId) {
        followingService.leave(authentication, linkId);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore().cachePrivate()).build();
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
