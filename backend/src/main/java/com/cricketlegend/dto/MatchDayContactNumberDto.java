package com.cricketlegend.dto;

/** docs/specs/172: the number of one match-day contact, returned only by the separate read, never in a list or the match detail. */
public record MatchDayContactNumberDto(String firstName, String phone) {}
