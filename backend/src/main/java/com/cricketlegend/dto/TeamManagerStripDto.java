package com.cricketlegend.dto;

import com.cricketlegend.domain.TeamManagerKind;
import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/164: a currently active team manager on a Matches or Team Selection card strip. The team the assignment is on (so a derby's strips can be split per side), a name, the kind and when
 * access ends (null when open-ended). Never an email, phone, id or note.
 */
public record TeamManagerStripDto(UUID teamId, String name, TeamManagerKind kind, Instant activeUntil) {}
