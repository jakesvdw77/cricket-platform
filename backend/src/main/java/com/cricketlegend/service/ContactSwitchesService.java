package com.cricketlegend.service;

import com.cricketlegend.dto.LinkSwitchesDto;
import com.cricketlegend.dto.UpdateSwitchesRequest;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/** docs/specs/171: the main contact sets what another contact, or the player's own login, may see and do. */
public interface ContactSwitchesService {

    /**
     * Replaces the five switches of one link of the held player. Only whoever {@code canManageAgents} (the main contact or
     * the adult player): 403 for any other contact, 404 for a key the caller does not hold or a link that is not an ACTIVE or
     * INVITED link of this player at this club, 409 for the main contact (never limited) or a follower (fixed set). Logged
     * at INFO with ids only.
     */
    LinkSwitchesDto update(Authentication authentication, String playerKey, UUID linkId, UpdateSwitchesRequest request);

    /**
     * Removes another contact, or the player's own login, from the held player at once. Only whoever {@code canManageAgents}:
     * 403 otherwise, 404 for a key the caller does not hold or a link that is not an ACTIVE CONTACT or PLAYER link of this
     * player at this club, 409 for the main contact (hand over instead), the caller's own link (use Leave) or a follower
     * (removed with DELETE /me/links/{id}). Logged at INFO with ids only.
     */
    void remove(Authentication authentication, String playerKey, UUID linkId);
}
