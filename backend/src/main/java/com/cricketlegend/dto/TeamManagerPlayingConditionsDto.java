package com.cricketlegend.dto;

import java.time.Instant;

/**
 * docs/specs/164 rule 19: the playing conditions of one league and season, with the names the Hub tab shows beside them.
 * {@code leagueName} is null for a friendly (no league); {@code conditions} and {@code uploadedAt} are null when none are saved.
 */
public record TeamManagerPlayingConditionsDto(
        String leagueName, String seasonLabel, Instant uploadedAt, MyPlayingConditionsDto conditions) {}
