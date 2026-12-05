package com.cricketlegend.domain;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/** The composite key of {@link MatchSideBowlingPlan}: one row per side and position. */
public class MatchSideBowlingPlanId implements Serializable {

    private UUID matchSideId;
    private Integer position;

    public MatchSideBowlingPlanId() {}

    public MatchSideBowlingPlanId(UUID matchSideId, Integer position) {
        this.matchSideId = matchSideId;
        this.position = position;
    }

    public UUID getMatchSideId() {
        return matchSideId;
    }

    public Integer getPosition() {
        return position;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof MatchSideBowlingPlanId that)) {
            return false;
        }
        return Objects.equals(matchSideId, that.matchSideId) && Objects.equals(position, that.position);
    }

    @Override
    public int hashCode() {
        return Objects.hash(matchSideId, position);
    }
}
