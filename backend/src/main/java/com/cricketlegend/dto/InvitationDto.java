package com.cricketlegend.dto;

import com.cricketlegend.domain.PersonLinkLevel;
import java.time.Instant;
import java.util.UUID;

/**
 * A waiting invitation for the caller's verified email (docs/specs/119). {@code level} (docs/specs/171) says whether the
 * invitee would become a contact, the player's own login or a follower; {@code makeMain} is only ever true for a contact.
 */
public record InvitationDto(
        UUID linkId,
        String playerName,
        String clubName,
        String invitedByName,
        boolean makeMain,
        Instant expiresAt,
        PersonLinkLevel level) {}
