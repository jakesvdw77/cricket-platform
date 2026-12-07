package com.cricketlegend.dto;

import java.util.List;
import java.util.UUID;

/**
 * A player the caller follows (docs/specs/171). Built by hand and carrying no contact, medical, date of birth or note field by
 * construction: only the follow's id, the player's name and the club(s). {@code linkId} is the key of every {@code
 * /api/v1/me/following/{linkId}} route.
 */
public record FollowingPlayerDto(UUID linkId, String firstName, String lastName, List<FollowingClubDto> clubs) {}
