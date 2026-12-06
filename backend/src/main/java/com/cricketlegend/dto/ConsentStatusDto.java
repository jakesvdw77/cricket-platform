package com.cricketlegend.dto;

/** docs/specs/168: whether the caller must accept, and the document to show (null when nothing is required or it is switched off). personKnown is false when the caller has no Person yet (required is then false too), so a client must not cache that answer. */
public record ConsentStatusDto(boolean required, boolean personKnown, ConsentDocumentDto document) {}
