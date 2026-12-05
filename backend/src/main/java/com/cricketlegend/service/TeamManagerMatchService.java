package com.cricketlegend.service;

import com.cricketlegend.dto.TeamManagerMatchDto;
import com.cricketlegend.dto.TeamManagerMatchSummaryDto;
import com.cricketlegend.dto.TeamManagerSquadDto;
import com.cricketlegend.dto.UpdateTeamManagerLinksRequest;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/164-team-manager.md, the person side behind {@code /api/v1/me/team-manager}: authorised only by the caller's own
 * active assignments (TeamManagerAccess), never by a role. Read models are built by hand like the other {@code My*} services.
 * Every read that carries contact numbers writes one INFO line with ids and counts only.
 */
public interface TeamManagerMatchService {

    /** The caller's matches inside their active window, live and upcoming first (soonest first), then recent. */
    List<TeamManagerMatchSummaryDto> matches(Authentication authentication);

    /** One match: 404 when not assigned, 403 TEAM_MANAGER_ACCESS_ENDED after the window. */
    TeamManagerMatchDto match(Authentication authentication, UUID matchId);

    /** Rule 20: set or clear the match's scoring and streaming links, inside the active window (403 after it). */
    TeamManagerMatchDto updateLinks(Authentication authentication, UUID matchId, UpdateTeamManagerLinksRequest request);

    /** The team's season squad with contacts: a standing assignment only (403 otherwise, 404 when none). */
    TeamManagerSquadDto squad(Authentication authentication, UUID teamId);
}
