package com.cricketlegend.dto;

import com.cricketlegend.domain.PlayingRole;
import java.util.List;

/**
 * docs/specs/164: one player as a team manager sees them, with the full name (the Hub rule). {@code battingPosition} is null
 * on a squad row and for a twelfth man. {@code contacts} follow rule 8 (a junior's parent or guardian, an adult's own number;
 * a missing number is simply absent). Deliberately carries no email, date of birth, address, medical detail or id.
 */
public record TeamManagerPlayerDto(
        String firstName,
        String lastName,
        Integer shirtNumber,
        Integer battingPosition,
        boolean captain,
        boolean keeper,
        boolean twelfth,
        PlayingRole role,
        List<TeamManagerContactDto> contacts) {}
