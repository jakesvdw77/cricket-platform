package com.cricketlegend.repository;

import java.util.UUID;

/** Recipients of a message and how many have read it, from one grouped query (docs/specs/161). */
public interface MessageReadCountView {

    UUID getMessageId();

    long getRecipientCount();

    long getReadCount();
}
