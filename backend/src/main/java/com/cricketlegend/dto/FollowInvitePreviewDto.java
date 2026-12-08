package com.cricketlegend.dto;

import java.util.List;

/** What a share-link holder sees before accepting (docs/specs/171): the player's first name and the club name(s), nothing else. */
public record FollowInvitePreviewDto(String firstName, List<String> clubNames) {}
