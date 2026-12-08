package com.cricketlegend.service;

import com.cricketlegend.dto.FollowInviteCreatedDto;
import com.cricketlegend.dto.FollowInvitePreviewDto;
import com.cricketlegend.dto.FollowInviteRequest;
import com.cricketlegend.dto.FollowingPlayerDto;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * docs/specs/171: a follower is invited, never requested. The player's main contact (or the adult player) invites an email address
 * or makes a single-use share link; the invitee accepts. An unknown, used, expired, cancelled or declined share-link token is one
 * identical 404. An email invitation is accepted through the existing invitations endpoints.
 */
public interface FollowInvitationService {

    /** The main contact or adult player invites a follower. 403 for anyone else; 409 for a duplicate; 429 past the daily cap. */
    FollowInviteCreatedDto invite(Authentication authentication, Jwt jwt, String playerKey, FollowInviteRequest request);

    /** What a share-link holder sees before accepting: the player's first name and club name(s), nothing else. */
    FollowInvitePreviewDto preview(Authentication authentication, String token);

    /** Any signed-in person with a verified email follows the player; the link is single use. */
    FollowingPlayerDto accept(Authentication authentication, Jwt jwt, String token);

    void decline(Authentication authentication, Jwt jwt, String token);
}
