package com.cricketlegend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A player a message was fixed to at send time (docs/specs/161-communication.md rule 2). {@link #readAt} is set the first
 * time anyone with access to the player opens the message (rule 4) and is never cleared.
 */
@Entity
@Table(name = "message_recipient")
@IdClass(MessageRecipientId.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MessageRecipient {

    @Id
    @Column(name = "message_id", nullable = false)
    private UUID messageId;

    @Id
    @Column(name = "player_profile_id", nullable = false)
    private UUID playerProfileId;

    @Column(name = "read_at")
    private Instant readAt;
}
