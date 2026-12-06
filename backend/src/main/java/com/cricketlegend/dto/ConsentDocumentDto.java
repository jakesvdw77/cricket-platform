package com.cricketlegend.dto;

import java.util.List;

/** docs/specs/168: the current consent document, shown on the screen. The body is markdown. */
public record ConsentDocumentDto(String key, String version, String title, String bodyMarkdown, List<ConsentCheckboxDto> checkboxes) {}
