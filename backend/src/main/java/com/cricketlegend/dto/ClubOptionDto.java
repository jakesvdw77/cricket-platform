package com.cricketlegend.dto;

import java.util.UUID;

/**
 * A club in the "which club" picker of the link request form ({@code GET /api/v1/me/clubs}). The slug is the club's address
 * (riverside in riverside.cricketlegend.co.za), so the form can preselect the club the person came from (docs/specs/169 rule 9).
 */
public record ClubOptionDto(UUID id, String name, String slug) {}
