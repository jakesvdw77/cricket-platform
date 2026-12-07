package com.cricketlegend.dto;

import com.cricketlegend.domain.AgentInviteMode;
import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.PersonLinkLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * {@code POST /api/v1/me/players/{playerKey}/agents} (docs/specs/119, 171): the main contact invites an email. {@code
 * level} (default {@code CONTACT}) says what the invitee becomes: another contact, or the player's own login ({@code
 * PLAYER}); {@code FOLLOWER} is not accepted on this path (use {@code follow-invites}). {@code preset} (optional) picks the starting switches
 * (see {@link LinkPreset}); {@code mode HANDOVER} is only for {@code CONTACT}.
 */
public record InviteAgentRequest(
        @NotBlank @Size(max = 255) String email,
        @NotNull AgentInviteMode mode,
        PersonLinkLevel level,
        LinkPreset preset) {

    /** A plain contact invitation, as before levels existed. */
    public InviteAgentRequest(String email, AgentInviteMode mode) {
        this(email, mode, null, null);
    }
}
