package com.cricketlegend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One message from a manager to a club, section, team or player (docs/specs/161-communication.md). Plain UUID columns,
 * like {@code Match}. Exactly one of {@link #sectionId}, {@link #teamId} and {@link #playerProfileId} is set, matching
 * {@link #audienceType} (a check constraint holds it). {@link #audienceLabel} is written at send time so a later rename
 * does not rewrite history. A delete is soft ({@link #deletedAt}): the row and its recipients stay for audit.
 */
@Entity
@Table(name = "message")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "club_id", nullable = false)
    private UUID clubId;

    @Enumerated(EnumType.STRING)
    @Column(name = "audience_type", nullable = false)
    private MessageAudienceType audienceType;

    @Column(name = "section_id")
    private UUID sectionId;

    @Column(name = "team_id")
    private UUID teamId;

    @Column(name = "player_profile_id")
    private UUID playerProfileId;

    @Column(name = "audience_label", nullable = false)
    private String audienceLabel;

    @Column(nullable = false)
    private String subject;

    @Column(nullable = false)
    private String body;

    @Column(name = "sent_by_person_id", nullable = false)
    private UUID sentByPersonId;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "deleted_by_person_id")
    private UUID deletedByPersonId;
}
