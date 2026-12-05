package com.cricketlegend.dto;

/**
 * docs/specs/164 "Notes Used Before": a note bullet this club has written on an earlier team manager assignment, offered in the
 * Assign dialog. {@code sameTeam} is true when it was written for the team being assigned. Text only, never a person.
 */
public record RecentNoteDto(String text, boolean sameTeam) {}
