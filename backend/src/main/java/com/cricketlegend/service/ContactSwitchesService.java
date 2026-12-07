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
}
