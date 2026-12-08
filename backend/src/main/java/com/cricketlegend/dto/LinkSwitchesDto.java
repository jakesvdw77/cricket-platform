package com.cricketlegend.dto;

/**
 * The five switches a main contact sets for another contact or the player's own login (docs/specs/171): stats and
 * results, schedule, availability, club updates, edit profile. Used in both directions (read on {@link MyPlayerAgentDto},
 * written by {@link UpdateSwitchesRequest}).
 */
public record LinkSwitchesDto(
        boolean statsResults, boolean schedule, boolean availability, boolean updates, boolean editProfile) {
}
