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

/**
 * docs/specs/168-consent-and-waiver.md: one person's acceptance of one version of a consent document. Append-only: it has no
 * setters and no repository method updates or deletes it; a new version of the wording adds a new row.
 */
@Entity
@Table(name = "consent_acceptance")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsentAcceptance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "person_id", nullable = false, updatable = false)
    private UUID personId;

    @Column(name = "document_key", nullable = false, updatable = false)
    private String documentKey;

    @Column(name = "document_version", nullable = false, updatable = false)
    private String documentVersion;

    @Column(name = "terms_accepted", nullable = false, updatable = false)
    private boolean termsAccepted;

    @Column(name = "name_visibility_accepted", nullable = false, updatable = false)
    private boolean nameVisibilityAccepted;

    @Column(name = "accepted_at", nullable = false, updatable = false)
    private Instant acceptedAt;

    @PrePersist
    void prePersist() {
        if (acceptedAt == null) {
            acceptedAt = Instant.now();
        }
    }
}
