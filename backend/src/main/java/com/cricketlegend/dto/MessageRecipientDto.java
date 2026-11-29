package com.cricketlegend.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/161-communication.md: one recipient of a message in the manager's "Read By" list. {@code read} is true when
 * {@code readAt} is set (rule 4: read is per player, set by opening).
 */
public record MessageRecipientDto(UUID playerProfileId, String playerName, boolean read, Instant readAt) {
}
