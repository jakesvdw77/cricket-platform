package com.cricketlegend.service;

import java.util.UUID;

/**
 * The short "you have been given access" email for a Match Scorer who already has an account (docs/specs/165 rule 9). A person
 * without an account gets Keycloak's own invitation instead. The assignment stands whether or not this arrives.
 */
public interface ScorerEmailService {

    /** Sends once the surrounding transaction has committed (at once when there is none). Never throws. */
    void sendAfterCommit(UUID assignmentId);
}
