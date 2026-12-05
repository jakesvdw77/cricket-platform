package com.cricketlegend.service;

import com.cricketlegend.dto.ScorerMatchDto;
import com.cricketlegend.dto.ScorerMatchSummaryDto;
import com.cricketlegend.dto.UpdateScorerLinksRequest;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/165-scorer-role.md, the person side behind {@code /api/v1/me/scorer}: authorised only by the caller's own active
 * Match Scorer assignments (ScorerAccess), never by a role. Read models are built by hand like the other {@code My*} services.
 * No response carries a contact, a plan or notes; every read writes one INFO line with ids and counts only.
 */
public interface ScorerMatchService {

    /** The caller's matches inside their active window, live and upcoming first (soonest first), then recent. No players. */
    List<ScorerMatchSummaryDto> matches(Authentication authentication);

    /** One match: 404 when not assigned, 403 SCORER_ACCESS_ENDED after the window or on a cancelled match. */
    ScorerMatchDto match(Authentication authentication, UUID matchId);

    /** Rule 12: set or clear the match's scoring and streaming links, inside the active window (403 after it). */
    ScorerMatchDto updateLinks(Authentication authentication, UUID matchId, UpdateScorerLinksRequest request);
}
