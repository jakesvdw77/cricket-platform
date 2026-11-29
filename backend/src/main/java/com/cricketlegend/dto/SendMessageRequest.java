package com.cricketlegend.dto;

import com.cricketlegend.domain.MessageAudienceType;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/**
 * docs/specs/161-communication.md: send a message. The id that matches {@code audienceType} is required (section, team
 * or player) and the others must be absent; subject (1 to 120) and body (1 to 2,000) are checked after trimming, in the
 * service, so the limits count what is stored.
 */
public record SendMessageRequest(
        @NotNull MessageAudienceType audienceType,
        UUID sectionId,
        UUID teamId,
        UUID playerProfileId,
        String subject,
        String body) {
}
