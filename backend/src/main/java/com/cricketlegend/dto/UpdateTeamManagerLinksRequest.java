package com.cricketlegend.dto;

import jakarta.validation.constraints.Size;

/**
 * docs/specs/164-team-manager.md, Rule 20: the only match edit a team manager has. Both links are optional; blank clears
 * a link. https only, checked in the service (and again on every read).
 */
public record UpdateTeamManagerLinksRequest(
        @Size(max = 1024) String scoringUrl,
        @Size(max = 1024) String streamingUrl) {}
