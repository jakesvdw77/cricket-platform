package com.cricketlegend.dto;

/** docs/specs/168: whether the caller must accept, and the document to show (null when nothing is required or it is switched off). */
public record ConsentStatusDto(boolean required, ConsentDocumentDto document) {}
