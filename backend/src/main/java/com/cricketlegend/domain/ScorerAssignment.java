package com.cricketlegend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
 * docs/specs/165-scorer-role.md: one person assigned as Match Scorer of one match, to set it up in an external scoring
 * application. It is not a spec 150 grant, carries no permission and is not a {@link TeamManagerAssignment}. The active window
 * is computed on read, never stored. There is deliberately no team and no notes column.
 */
@Entity
@Table(name = "scorer_assignment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ScorerAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "club_id", nullable = false)
    private UUID clubId;

    @Column(name = "match_id", nullable = false)
    private UUID matchId;

    @Column(name = "person_id", nullable = false)
    private UUID personId;

    @Column(name = "granted_by_person_id")
    private UUID grantedByPersonId;

    @Column(name = "invitation_sent_at")
    private Instant invitationSentAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
