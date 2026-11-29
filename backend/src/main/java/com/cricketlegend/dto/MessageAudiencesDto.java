package com.cricketlegend.dto;

import java.util.List;

/**
 * docs/specs/161-communication.md: what the caller may send to. {@code club} is true only for a club-wide Send grant.
 * Players come from the existing players list; the server re-checks every audience on send.
 */
public record MessageAudiencesDto(boolean club, List<MessageAudienceSectionDto> sections, List<MessageAudienceTeamDto> teams) {
}
