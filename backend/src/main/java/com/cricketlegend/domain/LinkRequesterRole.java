package com.cricketlegend.domain;

/**
 * Which button the person pressed when they asked the club to link a player (docs/specs/171, owner 2026-12-08): "I am a parent,
 * guardian or cricket agent" is {@code PARENT}, "I am a player" is {@code PLAYER}. Null on requests that predate it, so the
 * approving manager is still asked what access level to give.
 */
public enum LinkRequesterRole {
    PARENT,
    PLAYER
}
