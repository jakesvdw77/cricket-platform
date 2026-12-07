package com.cricketlegend.domain;

/**
 * What a {@link PersonLink} holder is for the player (docs/specs/171): a CONTACT (main or other: a parent, guardian,
 * cricket agent or the adult player's helper), the PLAYER (the player's own login) or a FOLLOWER (stats and results
 * only, never an actor on {@code /me/players/**}).
 */
public enum PersonLinkLevel {
    CONTACT,
    PLAYER,
    FOLLOWER
}
