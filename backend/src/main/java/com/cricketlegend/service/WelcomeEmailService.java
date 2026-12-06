package com.cricketlegend.service;

import java.util.UUID;

/**
 * The one-off welcome email sent the first time a person is attached to a login (docs/specs/170). Sign-in never depends on it.
 */
public interface WelcomeEmailService {

    /** Sends once the surrounding transaction has committed (at once when there is none). Never throws. */
    void sendAfterCommit(UUID personId);
}
