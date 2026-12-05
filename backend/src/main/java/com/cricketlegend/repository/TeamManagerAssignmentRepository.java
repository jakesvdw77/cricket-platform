package com.cricketlegend.repository;

import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** docs/specs/164-team-manager.md. */
public interface TeamManagerAssignmentRepository extends JpaRepository<TeamManagerAssignment, UUID> {

    List<TeamManagerAssignment> findByPersonId(UUID personId);

    /** Rule 22: the club's assignments, newest first, to offer previous people again. */
    List<TeamManagerAssignment> findByClubIdOrderByCreatedAtDesc(UUID clubId);

    List<TeamManagerAssignment> findByTeamId(UUID teamId);

    List<TeamManagerAssignment> findByTeamIdIn(Collection<UUID> teamIds);

    /** One query for a list's strips: the standing (not MATCH) assignments of these teams, pass {@code TeamManagerKind.MATCH} as {@code excluded}. */
    List<TeamManagerAssignment> findByTeamIdInAndKindNot(Collection<UUID> teamIds, TeamManagerKind excluded);

    /** One query for a list's strips: the MATCH assignments of these matches. */
    List<TeamManagerAssignment> findByMatchIdIn(Collection<UUID> matchIds);

    /** Rule 11: the same person, team, kind and scope id (season, league season or match, whichever the kind uses). */
    @Query("SELECT a FROM TeamManagerAssignment a WHERE a.personId = :personId AND a.teamId = :teamId AND a.kind = :kind "
            + "AND ((a.kind = com.cricketlegend.domain.TeamManagerKind.SEASON AND a.seasonId = :scopeId) "
            + "OR (a.kind = com.cricketlegend.domain.TeamManagerKind.LEAGUE AND a.leagueSeasonId = :scopeId) "
            + "OR (a.kind = com.cricketlegend.domain.TeamManagerKind.MATCH AND a.matchId = :scopeId))")
    Optional<TeamManagerAssignment> findDuplicate(
            @Param("personId") UUID personId,
            @Param("teamId") UUID teamId,
            @Param("kind") TeamManagerKind kind,
            @Param("scopeId") UUID scopeId);

    /** Invitations sent for this club since {@code since} (shared with grants by InvitationLimiter). */
    @Query("SELECT COUNT(a) FROM TeamManagerAssignment a WHERE a.clubId = :clubId AND a.invitationSentAt >= :since")
    long countInvitationsSince(@Param("clubId") UUID clubId, @Param("since") Instant since);
}
