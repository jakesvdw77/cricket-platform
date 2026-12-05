package com.cricketlegend.domain;

/** The scope of a {@link TeamManagerAssignment} (docs/specs/164-team-manager.md). SEASON and LEAGUE are standing; MATCH is on the day. */
public enum TeamManagerKind {
    SEASON,
    LEAGUE,
    MATCH
}
