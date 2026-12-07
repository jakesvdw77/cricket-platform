package com.cricketlegend.dto;

/** {@code PUT /api/v1/me/players/{playerKey}/contacts/{linkId}/switches} (docs/specs/171): all five switches, replaced as a set. */
public record UpdateSwitchesRequest(
        boolean statsResults, boolean schedule, boolean availability, boolean updates, boolean editProfile) {
}
