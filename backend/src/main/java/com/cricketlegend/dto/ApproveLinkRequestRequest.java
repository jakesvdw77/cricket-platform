package com.cricketlegend.dto;

import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.MainAgentMode;
import com.cricketlegend.domain.PersonLinkLevel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/**
 * {@code POST .../link-requests/{id}/approve}. Exactly one of {@code playerId} and {@code newPlayer}; {@code confirm}
 * must be {@code true}, enforced by the server (docs/specs/119). {@code level} (docs/specs/171, default {@code CONTACT})
 * is what the requester becomes: a contact, or the player's own login ({@code PLAYER}, never the main contact); {@code
 * preset} optionally picks the starting switches. {@code FOLLOWER} is refused (a follow is decided by the main contact).
 */
public record ApproveLinkRequestRequest(
        UUID playerId,
        @Valid NewLinkedPlayerRequest newPlayer,
        @NotNull MainAgentMode mainAgentMode,
        @NotNull Boolean confirm,
        PersonLinkLevel level,
        LinkPreset preset) {

    /** A plain contact approval, as before levels existed. */
    public ApproveLinkRequestRequest(
            UUID playerId, NewLinkedPlayerRequest newPlayer, MainAgentMode mainAgentMode, Boolean confirm) {
        this(playerId, newPlayer, mainAgentMode, confirm, null, null);
    }
}
