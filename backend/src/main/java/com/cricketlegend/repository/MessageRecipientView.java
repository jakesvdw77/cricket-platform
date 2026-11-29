package com.cricketlegend.repository;

import java.time.Instant;
import java.util.UUID;

/** One recipient of a message with the player's name, for the manager's "Read By" list (docs/specs/161). */
public interface MessageRecipientView {

    UUID getPlayerProfileId();

    String getFirstName();

    String getLastName();

    Instant getReadAt();
}
