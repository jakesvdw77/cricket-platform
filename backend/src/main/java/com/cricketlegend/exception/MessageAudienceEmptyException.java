package com.cricketlegend.exception;

/** A message audience resolves to no players (docs/specs/161-communication.md rule 2). Maps to HTTP 400. */
public class MessageAudienceEmptyException extends ValidationException {
    public MessageAudienceEmptyException() {
        super("There is nobody to send this to");
    }
}
