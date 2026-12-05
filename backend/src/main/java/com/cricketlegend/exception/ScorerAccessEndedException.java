package com.cricketlegend.exception;

/**
 * docs/specs/165-scorer-role.md rule 7: the person is assigned as Match Scorer, but the window has closed (or the match was
 * cancelled). Maps to HTTP 403 with {@code code} SCORER_ACCESS_ENDED. Deliberately not {@link TeamManagerAccessEndedException}:
 * the two roles' ended behaviour may change independently.
 */
public class ScorerAccessEndedException extends RuntimeException {

    public static final String CODE = "SCORER_ACCESS_ENDED";

    public ScorerAccessEndedException() {
        super("Access to this match has ended.");
    }
}
