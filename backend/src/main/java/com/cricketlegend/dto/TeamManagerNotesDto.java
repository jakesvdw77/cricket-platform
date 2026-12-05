package com.cricketlegend.dto;

import java.util.List;

/** docs/specs/164 rule 17: the bullet notes of one assignment, for the edit dialog. Never part of a list. */
public record TeamManagerNotesDto(List<String> notes) {}
