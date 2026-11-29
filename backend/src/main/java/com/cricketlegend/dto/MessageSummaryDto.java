package com.cricketlegend.dto;

import com.cricketlegend.domain.MessageAudienceType;
import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/161-communication.md: one row of the manager's Communication list. {@code snippet} is the first line of the
 * body, cut to 140 characters; {@code canDelete} applies rule 7 for this caller.
 */
public record MessageSummaryDto(
        UUID id,
        String subject,
        MessageAudienceType audienceType,
        String audienceLabel,
        Instant sentAt,
        String sentByName,
        long recipientCount,
        long readCount,
        boolean canDelete,
        String snippet) {
}
