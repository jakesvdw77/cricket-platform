package com.cricketlegend.dto;

import com.cricketlegend.domain.PersonLinkLevel;
import java.time.Instant;
import java.util.UUID;

/**
 * A waiting invitation for the caller's verified email (docs/specs/119). {@code level} (docs/specs/171) says whether the
 * invitee would become a contact, the player's own login or a follower; {@code makeMain} is only ever true for a contact.
 * {@code phoneWanted} (docs/specs/164 rule 8) asks the card to nudge for the invitee's phone: they would be a junior's main contact and
 * neither the child's profile nor their own account holds a number yet.
 */
public record InvitationDto(
        UUID linkId,
        String playerName,
        String clubName,
        String invitedByName,
        boolean makeMain,
        Instant expiresAt,
        PersonLinkLevel level,
        boolean phoneWanted) {

    /** Without the phone nudge (docs/specs/164 rule 8): the earlier shape, so callers and tests that predate it still compile. */
    public InvitationDto(UUID linkId, String playerName, String clubName, String invitedByName, boolean makeMain, Instant expiresAt, PersonLinkLevel level) {
        this(linkId, playerName, clubName, invitedByName, makeMain, expiresAt, level, false);
    }
}
