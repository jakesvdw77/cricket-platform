package com.cricketlegend.dto;

import java.time.Instant;

/**
 * docs/specs/165 rule 19: a Match Scorer on a Matches or Team Selection card strip (ended assignments included). A name and when
 * access ends, nothing else: never an email, phone or id.
 */
public record ScorerStripDto(String name, Instant activeUntil) {}
