package com.cricketlegend.dto;

/**
 * PUT .../sides/{sideId}/lineup-order payload (docs/specs/163-announce-lineup-order.md). {@code showBattingOrder} is
 * required, but checked in the service after the permission check, so a caller without access gets 403, not 400.
 */
public record LineupOrderRequest(Boolean showBattingOrder) {
}
