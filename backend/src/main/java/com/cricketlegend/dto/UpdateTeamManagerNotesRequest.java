package com.cricketlegend.dto;

import java.util.List;

/** docs/specs/164 rule 17: replaces the notes of an assignment; an empty list clears them. */
public record UpdateTeamManagerNotesRequest(List<String> notes) {}
