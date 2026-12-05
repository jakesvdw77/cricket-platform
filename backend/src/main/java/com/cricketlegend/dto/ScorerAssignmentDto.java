package com.cricketlegend.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * docs/specs/165: one Match Scorer assignment on the manager side. Deliberately carries no email or phone. {@code active} and
 * {@code activeUntil} are computed at request time. {@code self} marks the caller's own assignment, which the UI tags You (a scorer may remove their own assignment).
 */
public record ScorerAssignmentDto(
        UUID id, UUID matchId, String name, boolean invited, boolean active, Instant activeUntil, boolean self) {}
