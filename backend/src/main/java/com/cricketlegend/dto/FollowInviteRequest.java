package com.cricketlegend.dto;

import jakarta.validation.constraints.Size;

/**
 * {@code POST /api/v1/me/players/{playerKey}/follow-invites} (docs/specs/171). With an {@code email} the invitation is sent to
 * that address; without one a single-use share link is made and returned once.
 */
public record FollowInviteRequest(@Size(max = 255) String email) {}
