package com.cricketlegend.dto;

import jakarta.validation.constraints.Size;

/**
 * docs/specs/165 rule 12: the only match edit a Match Scorer has. Both links are optional; blank clears a link. https only,
 * checked in the service with the shared {@code HttpsLink} rule (and again on every read).
 */
public record UpdateScorerLinksRequest(
        @Size(max = 1024) String scoringUrl,
        @Size(max = 1024) String streamingUrl) {}
