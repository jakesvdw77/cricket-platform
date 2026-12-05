package com.cricketlegend.dto;

import com.cricketlegend.domain.TeamManagerKind;
import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/164: one assignment on the manager side. Deliberately carries no email, phone or notes (the notes have their own
 * endpoint). {@code active} and {@code activeUntil} are computed at request time; {@code activeUntil} is null when the
 * assignment is open-ended. {@code self} marks the caller's own assignment, which cannot be removed.
 */
public record TeamManagerAssignmentDto(
        UUID id,
        UUID teamId,
        String name,
        TeamManagerKind kind,
        String scopeLabel,
        UUID seasonId,
        UUID leagueSeasonId,
        UUID matchId,
        boolean invited,
        boolean active,
        Instant activeUntil,
        boolean self) {}
