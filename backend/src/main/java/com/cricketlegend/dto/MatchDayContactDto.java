package com.cricketlegend.dto;

import java.util.UUID;

/** docs/specs/172: who a selected player may call on match day. No number: that is a separate read. {@code managerId} is the Person id. */
public record MatchDayContactDto(UUID managerId, String firstName, String role) {}
