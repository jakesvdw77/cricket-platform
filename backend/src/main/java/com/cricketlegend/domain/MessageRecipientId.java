package com.cricketlegend.domain;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/** The composite key of {@link MessageRecipient}: one row per message and player. */
public class MessageRecipientId implements Serializable {

    private UUID messageId;
    private UUID playerProfileId;

    public MessageRecipientId() {}

    public MessageRecipientId(UUID messageId, UUID playerProfileId) {
        this.messageId = messageId;
        this.playerProfileId = playerProfileId;
    }

    public UUID getMessageId() {
        return messageId;
    }

    public UUID getPlayerProfileId() {
        return playerProfileId;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof MessageRecipientId that)) {
            return false;
        }
        return Objects.equals(messageId, that.messageId) && Objects.equals(playerProfileId, that.playerProfileId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(messageId, playerProfileId);
    }
}
