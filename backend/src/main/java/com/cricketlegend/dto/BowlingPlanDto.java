package com.cricketlegend.dto;

import java.util.List;
import java.util.UUID;

/** GET .../sides/{sideId}/bowling-plan (docs/specs/164 rule 16): the rows in order, empty when there is no plan. */
public record BowlingPlanDto(List<Row> rows) {

    /** One suggested bowler; the position is the row's place in the list. */
    public record Row(UUID playerId, String firstName, String lastName, Integer plannedOvers, String note) {}
}
