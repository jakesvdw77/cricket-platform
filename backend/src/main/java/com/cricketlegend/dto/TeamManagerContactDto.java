package com.cricketlegend.dto;

/** docs/specs/164 rule 8: a number to call and who answers it (for example "Parent or guardian"). Never an email. */
public record TeamManagerContactDto(String label, String phone) {}
