package com.cricketlegend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One row of a side's optional bowling plan (docs/specs/164-team-manager.md rule 16): the suggested bowler at {@link
 * #position}, with optional planned overs and a short note. The player is one of the side's XI.
 */
@Entity
@Table(name = "match_side_bowling_plan")
@IdClass(MatchSideBowlingPlanId.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MatchSideBowlingPlan {

    @Id
    @Column(name = "match_side_id", nullable = false)
    private UUID matchSideId;

    @Id
    @Column(name = "position", nullable = false)
    private Integer position;

    @Column(name = "player_id", nullable = false)
    private UUID playerId;

    @Column(name = "planned_overs")
    private Integer plannedOvers;

    @Column(name = "note", length = 80)
    private String note;
}
