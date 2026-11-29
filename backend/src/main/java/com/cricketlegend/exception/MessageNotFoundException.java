package com.cricketlegend.exception;

/** A message that does not exist, is deleted, or is not visible to the caller (docs/specs/161-communication.md). Maps to HTTP 404. */
public class MessageNotFoundException extends NotFoundException {
    public MessageNotFoundException() {
        super("Message not found");
    }
}
