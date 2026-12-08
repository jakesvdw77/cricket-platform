package com.cricketlegend.domain;

/**
 * The starting switches written onto a new {@link PersonLink} (docs/specs/171). A main contact can change them afterwards.
 * {@code CONTACT}: every switch on. {@code PLAYER_JUNIOR}: stats and results, schedule and club updates on; availability
 * and edit profile off. {@code PLAYER_ADULT}: every switch on (today's behaviour).
 */
public enum LinkPreset {
    CONTACT,
    PLAYER_JUNIOR,
    PLAYER_ADULT
}
