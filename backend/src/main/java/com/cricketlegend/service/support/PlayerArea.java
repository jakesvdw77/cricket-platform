package com.cricketlegend.service.support;

/**
 * The five areas a main contact can switch on or off for another contact or the player's own login (docs/specs/171).
 * Each {@code /me/players/**} read or write names the one area it belongs to; {@link HeldPlayer#can} answers it.
 */
public enum PlayerArea {
    /** Stats, results, leaderboards and awards. */
    STATS_RESULTS,
    /** Fields, leagues, matches and team links. */
    SCHEDULE,
    /** Reading and answering polls, and poll history. */
    AVAILABILITY,
    /** Messages, gallery and club information (not the club contact directory, which keeps its own rule). */
    UPDATES,
    /** Editing the player's profile ({@code PUT /me/players/{key}}). */
    EDIT_PROFILE
}
