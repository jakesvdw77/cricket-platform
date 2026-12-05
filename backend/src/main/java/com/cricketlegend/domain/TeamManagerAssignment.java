package com.cricketlegend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * docs/specs/164-team-manager.md: one person looking after one of the club's teams for a season, a league season or one
 * match. It is not a spec 150 grant and carries no permission. Exactly one of {@code seasonId}, {@code leagueSeasonId}
 * and {@code matchId} is set, matching {@code kind} (a database CHECK). The active window is computed on read, never stored.
 */
@Entity
@Table(name = "team_manager_assignment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TeamManagerAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "club_id", nullable = false)
    private UUID clubId;

    @Column(name = "person_id", nullable = false)
    private UUID personId;

    @Column(name = "team_id", nullable = false)
    private UUID teamId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TeamManagerKind kind;

    @Column(name = "season_id")
    private UUID seasonId;

    @Column(name = "league_season_id")
    private UUID leagueSeasonId;

    @Column(name = "match_id")
    private UUID matchId;

    @Column(name = "granted_by_person_id")
    private UUID grantedByPersonId;

    @Column(name = "invitation_sent_at")
    private Instant invitationSentAt;

    /** Bullet points, one per line, null when none (spec 164 rule 17). */
    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    /** The one scope id the kind uses. */
    public UUID scopeId() {
        return switch (kind) {
            case SEASON -> seasonId;
            case LEAGUE -> leagueSeasonId;
            case MATCH -> matchId;
        };
    }
}
