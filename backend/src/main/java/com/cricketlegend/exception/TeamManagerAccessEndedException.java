package com.cricketlegend.exception;

/**
 * docs/specs/164-team-manager.md rule 4: the person is assigned, but the window has closed (or the match was cancelled).
 * Maps to HTTP 403 with {@code code} TEAM_MANAGER_ACCESS_ENDED.
 */
public class TeamManagerAccessEndedException extends RuntimeException {

    public static final String CODE = "TEAM_MANAGER_ACCESS_ENDED";

    public TeamManagerAccessEndedException() {
        super("Your access to this match has ended.");
    }
}
