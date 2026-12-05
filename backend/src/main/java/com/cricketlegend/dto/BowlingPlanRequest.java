package com.cricketlegend.dto;

import java.util.List;
import java.util.UUID;

/**
 * PUT .../sides/{sideId}/bowling-plan payload (docs/specs/164 rule 16): the whole plan in order. An empty list clears it.
 * The limits are checked in the service after the permission check.
 */
public record BowlingPlanRequest(List<Row> rows) {

    public record Row(UUID playerId, Integer plannedOvers, String note) {}
}
