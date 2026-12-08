package com.cricketlegend.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * A follower invitation just made (docs/specs/171). {@code token} and {@code shareUrl} are present only for a share link and only
 * in this response: the server keeps a hash, so they can never be shown again. {@code maskedEmail} is present only for an email
 * invitation.
 */
public record FollowInviteCreatedDto(UUID linkId, String maskedEmail, Instant expiresAt, String token, String shareUrl) {}
