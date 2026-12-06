package com.cricketlegend.dto;

/** docs/specs/168: both ticks must be true and the version must be the current one (checked in the service, 400 otherwise). */
public record AcceptConsentRequest(String version, boolean termsAccepted, boolean nameVisibilityAccepted) {}
