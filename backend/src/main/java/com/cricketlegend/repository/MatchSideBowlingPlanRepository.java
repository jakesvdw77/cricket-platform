package com.cricketlegend.repository;

import com.cricketlegend.domain.MatchSideBowlingPlan;
import com.cricketlegend.domain.MatchSideBowlingPlanId;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** See docs/specs/164-team-manager.md rule 16. */
public interface MatchSideBowlingPlanRepository extends JpaRepository<MatchSideBowlingPlan, MatchSideBowlingPlanId> {

    List<MatchSideBowlingPlan> findByMatchSideIdOrderByPosition(UUID matchSideId);

    /** Batched read for several sides. */
    List<MatchSideBowlingPlan> findByMatchSideIdIn(Collection<UUID> matchSideIds);

    void deleteByMatchSideId(UUID matchSideId);

    void deleteByMatchSideIdAndPlayerId(UUID matchSideId, UUID playerId);
}
