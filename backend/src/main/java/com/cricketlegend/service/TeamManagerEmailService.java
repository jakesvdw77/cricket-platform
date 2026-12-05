package com.cricketlegend.service;

import java.util.UUID;

/**
 * The short "you have been given access" email for a team manager who already has an account (docs/specs/164 rule 10). A
 * person without an account gets Keycloak's own invitation instead. The assignment stands whether or not this arrives.
 */
public interface TeamManagerEmailService {

    /** Sends once the surrounding transaction has committed (at once when there is none). Never throws. */
    void sendAfterCommit(UUID assignmentId);
}
