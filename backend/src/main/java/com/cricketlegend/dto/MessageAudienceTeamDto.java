package com.cricketlegend.dto;

import java.util.UUID;

/** docs/specs/161-communication.md: a team the caller may send a message to. */
public record MessageAudienceTeamDto(UUID id, String name, UUID sectionId) {
}
