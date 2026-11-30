package com.cricketlegend.dto;

import jakarta.validation.constraints.NotNull;

/** PUT .../sides/{sideId}/lineup-order payload (docs/specs/163-announce-lineup-order.md). */
public record LineupOrderRequest(@NotNull Boolean showBattingOrder) {
}
