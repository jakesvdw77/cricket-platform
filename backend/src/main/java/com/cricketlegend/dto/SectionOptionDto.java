package com.cricketlegend.dto;

import java.util.UUID;

/**
 * A section in the "which section" picker of the link request form ({@code GET /api/v1/me/clubs/{clubId}/sections}).
 * {@code groupLabel} is the path of the section's ancestors, top first, joined with " › " ("Juniors › Boys"), when there are any.
 */
public record SectionOptionDto(UUID id, String name, String groupLabel) {}
