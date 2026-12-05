package com.cricketlegend.controller;

import com.cricketlegend.dto.TeamManagerMatchDto;
import com.cricketlegend.dto.TeamManagerMatchSummaryDto;
import com.cricketlegend.dto.TeamManagerSquadDto;
import com.cricketlegend.service.TeamManagerMatchService;
import com.cricketlegend.dto.UpdateTeamManagerLinksRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/164-team-manager.md, the person side. Like the other {@code /api/v1/me/**} controllers it carries no annotation:
 * the URL is "authenticated" and the real authorisation is the caller's own active assignment
 * ({@code TeamManagerAccess}), decided in the service from the session, never from a client-supplied person. Responses carry
 * contact numbers, so they are {@code Cache-Control: private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me/team-manager")
class MeTeamManagerController {

    private final TeamManagerMatchService matchService;

    MeTeamManagerController(TeamManagerMatchService matchService) {
        this.matchService = matchService;
    }

    @GetMapping("/matches")
    ResponseEntity<List<TeamManagerMatchSummaryDto>> matches(Authentication authentication) {
        return noStore(matchService.matches(authentication));
    }

    @GetMapping("/matches/{matchId}")
    ResponseEntity<TeamManagerMatchDto> match(Authentication authentication, @PathVariable UUID matchId) {
        return noStore(matchService.match(authentication, matchId));
    }

    @PutMapping("/matches/{matchId}/links")
    ResponseEntity<TeamManagerMatchDto> updateLinks(
            Authentication authentication, @PathVariable UUID matchId, @Valid @RequestBody UpdateTeamManagerLinksRequest request) {
        return noStore(matchService.updateLinks(authentication, matchId, request));
    }

    @GetMapping("/teams/{teamId}/squad")
    ResponseEntity<TeamManagerSquadDto> squad(Authentication authentication, @PathVariable UUID teamId) {
        return noStore(matchService.squad(authentication, teamId));
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
