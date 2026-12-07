package com.cricketlegend.controller;

import com.cricketlegend.dto.FollowInviteCreatedDto;
import com.cricketlegend.dto.FollowInvitePreviewDto;
import com.cricketlegend.dto.FollowInviteRequest;
import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.service.FollowInvitationService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/171: follower invitations. Like the other {@code /api/v1/me/**} controllers it carries no annotation: inviting is
 * decided by {@code MyPlayerAccess} (the player's main contact or the adult player) and a share link is the secret, both in the
 * service from the session. The create response holds the raw share token once, so every response is {@code Cache-Control:
 * private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me")
class MeFollowInvitesController {

    private final FollowInvitationService followInvitationService;

    MeFollowInvitesController(FollowInvitationService followInvitationService) {
        this.followInvitationService = followInvitationService;
    }

    @PostMapping("/players/{playerKey}/follow-invites")
    ResponseEntity<FollowInviteCreatedDto> invite(
            Authentication authentication,
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String playerKey,
            @RequestBody(required = false) @Valid FollowInviteRequest request) {
        return noStore(followInvitationService.invite(authentication, jwt, playerKey, request));
    }

    @GetMapping("/follow-invites/{token}")
    ResponseEntity<FollowInvitePreviewDto> preview(Authentication authentication, @PathVariable String token) {
        return noStore(followInvitationService.preview(authentication, token));
    }

    @PostMapping("/follow-invites/{token}/accept")
    ResponseEntity<FollowingPlayerDto> accept(
            Authentication authentication, @AuthenticationPrincipal Jwt jwt, @PathVariable String token) {
        return noStore(followInvitationService.accept(authentication, jwt, token));
    }

    @PostMapping("/follow-invites/{token}/decline")
    ResponseEntity<Void> decline(Authentication authentication, @AuthenticationPrincipal Jwt jwt, @PathVariable String token) {
        followInvitationService.decline(authentication, jwt, token);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore().cachePrivate()).build();
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
