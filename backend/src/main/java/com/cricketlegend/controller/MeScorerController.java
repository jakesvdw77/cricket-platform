package com.cricketlegend.controller;

import com.cricketlegend.dto.ScorerMatchDto;
import com.cricketlegend.dto.ScorerMatchSummaryDto;
import com.cricketlegend.dto.UpdateScorerLinksRequest;
import com.cricketlegend.service.ScorerMatchService;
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
 * docs/specs/165-scorer-role.md, the person side. Like the other {@code /api/v1/me/**} controllers it carries no annotation: the
 * URL is "authenticated" and the real authorisation is the caller's own active assignment ({@code ScorerAccess}), decided in the
 * service from the session, never from a client-supplied person. Every response is {@code Cache-Control: private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me/scorer")
class MeScorerController {

    private final ScorerMatchService matchService;

    MeScorerController(ScorerMatchService matchService) {
        this.matchService = matchService;
    }

    @GetMapping("/matches")
    ResponseEntity<List<ScorerMatchSummaryDto>> matches(Authentication authentication) {
        return noStore(matchService.matches(authentication));
    }

    @GetMapping("/matches/{matchId}")
    ResponseEntity<ScorerMatchDto> match(Authentication authentication, @PathVariable UUID matchId) {
        return noStore(matchService.match(authentication, matchId));
    }

    @PutMapping("/matches/{matchId}/links")
    ResponseEntity<ScorerMatchDto> updateLinks(
            Authentication authentication, @PathVariable UUID matchId, @Valid @RequestBody UpdateScorerLinksRequest request) {
        return noStore(matchService.updateLinks(authentication, matchId, request));
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
