package com.cricketlegend.repository;

import com.cricketlegend.domain.ScorerAssignment;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** docs/specs/165-scorer-role.md. */
public interface ScorerAssignmentRepository extends JpaRepository<ScorerAssignment, UUID> {

    List<ScorerAssignment> findByPersonId(UUID personId);

    /** The same person on the same match (at most one: ux_scorer_person_match). */
    Optional<ScorerAssignment> findByPersonIdAndMatchId(UUID personId, UUID matchId);

    List<ScorerAssignment> findByMatchId(UUID matchId);

    /** One query for a page's strips. */
    List<ScorerAssignment> findByMatchIdIn(Collection<UUID> matchIds);

    /** Rule 10: the club's scorer assignments, newest first, to offer previous people again. */
    List<ScorerAssignment> findByClubIdOrderByCreatedAtDesc(UUID clubId);

    /** Invitations sent for this club since {@code since} (shared with grants and team managers by InvitationLimiter). */
    @Query("SELECT COUNT(a) FROM ScorerAssignment a WHERE a.clubId = :clubId AND a.invitationSentAt >= :since")
    long countInvitationsSince(@Param("clubId") UUID clubId, @Param("since") Instant since);
}
