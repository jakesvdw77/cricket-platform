package com.cricketlegend.dto;

import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import java.time.Instant;
import java.util.UUID;

/**
 * One agent in the list every linked agent sees for a player (docs/specs/121, Decision 23): all ACTIVE agents including
 * the caller ({@code you}), the main agent first. {@code name} is given to every viewer; {@code maskedEmail} and
 * {@code linkId} only to the main agent (or the adult player), null for everyone else, so no agent ever receives another
 * agent's email. An {@code INVITED} entry is an invitation the main agent sent (main agent only), shown by the masked
 * invited email. {@code level} and {@code switches} (docs/specs/171) are given only with the link id, to whoever
 * {@code canManageAgents}; {@code switches} is null for the main contact, who is never limited by a switch.
 *
 * <p>docs/specs/171: to a viewer who {@code canManageAgents} the list also holds the player's followers ({@code level}
 * {@code FOLLOWER}, status {@code ACTIVE} by name, or {@code INVITED}): an email invitation by masked address, a share link as the
 * name "Link invite" with no address. {@code expiresAt} is set only on an {@code INVITED} entry. Followers have no switches and are
 * never counted in {@code agentCount}; other viewers never see them.
 */
public record MyPlayerAgentDto(
        UUID linkId,
        String name,
        String maskedEmail,
        boolean main,
        PersonLinkStatus status,
        boolean you,
        PersonLinkLevel level,
        LinkSwitchesDto switches,
        Instant expiresAt) {
}
