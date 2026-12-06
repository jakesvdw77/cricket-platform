package com.cricketlegend.dto;

import java.time.Instant;

/** docs/specs/168: the stored acceptance (the first one, when the same version is posted twice). */
public record ConsentAcceptanceDto(String documentKey, String version, boolean termsAccepted, boolean nameVisibilityAccepted, Instant acceptedAt) {}
