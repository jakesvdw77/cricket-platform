package com.cricketlegend.dto;

import java.util.UUID;

/** One club a followed player is registered at (docs/specs/171); {@code clubId} is the optional {@code ?clubId=} of the stats and results reads. */
public record FollowingClubDto(UUID clubId, String name) {}
