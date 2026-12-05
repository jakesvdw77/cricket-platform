package com.cricketlegend.dto;

/**
 * docs/specs/165 rules 6, 14 and 15: one player as a Match Scorer sees them. The full name (the scorer types it into another
 * system), the batting position (null for a twelfth man or a player not yet placed), the shirt number and the markers.
 * <b>There is deliberately no contact, role plan, notes, date of birth, address, medical or id field here</b>, so a mapping
 * mistake cannot leak one.
 */
public record ScorerPlayerDto(
        Integer position, String name, Integer shirtNumber, boolean captain, boolean wicketkeeper, boolean twelfthMan) {}
