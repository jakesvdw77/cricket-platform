package com.cricketlegend.dto;

/**
 * docs/specs/164 rule 22: someone offered in the Assign dialog's picker so the same person is chosen, not retyped: a club manager of this club
 * (source {@code CLUB_MANAGER}, for the manager who also manages the team) or someone this club has assigned as a team manager before
 * (source {@code USED_BEFORE}). Name and email only (a manager assigning already works with these); no phone, date of birth or account detail.
 */
public record TeamManagerPersonDto(String firstName, String lastName, String email, String source) {}
