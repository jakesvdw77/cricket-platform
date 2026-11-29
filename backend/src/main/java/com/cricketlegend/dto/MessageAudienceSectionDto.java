package com.cricketlegend.dto;

import java.util.UUID;

/** docs/specs/161-communication.md: a section the caller may send a message to. */
public record MessageAudienceSectionDto(UUID id, String name) {
}
