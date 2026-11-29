package com.cricketlegend.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/161-communication.md: one message in a held player's Notifications. No sender name; {@code audienceLabel}
 * is "Direct" for a message sent to this player alone, so a player's name is never shown back.
 */
public record MyMessageDto(UUID id, String subject, String body, String audienceLabel, Instant sentAt, boolean read) {
}
