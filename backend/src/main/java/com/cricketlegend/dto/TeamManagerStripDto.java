package com.cricketlegend.dto;

import com.cricketlegend.domain.TeamManagerKind;
import java.time.Instant;

/**
 * docs/specs/164: a currently active team manager on a Matches or Team Selection card strip. A name, the kind and when
 * access ends (null when open-ended). Never an email, phone, id or note.
 */
public record TeamManagerStripDto(String name, TeamManagerKind kind, Instant activeUntil) {}
