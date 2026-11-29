package com.cricketlegend.dto;

import com.cricketlegend.domain.MessageAudienceType;
import java.time.Instant;
import java.util.UUID;

/** docs/specs/161-communication.md: one message with its full body, for the manager's view dialog. */
public record MessageDto(
        UUID id,
        String subject,
        String body,
        MessageAudienceType audienceType,
        String audienceLabel,
        Instant sentAt,
        String sentByName,
        long recipientCount,
        long readCount,
        boolean canDelete) {
}
