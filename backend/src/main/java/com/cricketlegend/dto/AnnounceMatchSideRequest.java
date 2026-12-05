package com.cricketlegend.dto;

/**
 * Optional body of POST .../sides/{sideId}/announce (docs/specs/163-announce-lineup-order.md). A null
 * {@code showBattingOrder}, or no body at all, keeps the side's current setting.
 */
public record AnnounceMatchSideRequest(Boolean showBattingOrder) {
}
