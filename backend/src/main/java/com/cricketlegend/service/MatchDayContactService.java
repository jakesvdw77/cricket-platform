package com.cricketlegend.service;

import com.cricketlegend.dto.MatchDayContactNumberDto;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/** docs/specs/172: the number of a team manager, asked for by a selected held player around the match. */
public interface MatchDayContactService {

    /**
     * The manager's first name and phone. One identical 404 outside the window, for a player not selected, a manager not
     * assigned to the match, or a manager without a phone. Authorised through MyPlayerAccess with the schedule area.
     */
    MatchDayContactNumberDto get(Authentication authentication, String playerKey, UUID matchId, UUID managerId);
}
