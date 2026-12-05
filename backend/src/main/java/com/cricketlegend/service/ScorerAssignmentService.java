package com.cricketlegend.service;

import com.cricketlegend.dto.AddScorerRequest;
import com.cricketlegend.dto.AddScorerResultDto;
import com.cricketlegend.dto.ScorerAssignmentDto;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/165-scorer-role.md, the manager side: who is assigned as Match Scorer of a match. An assignment is not a spec 150
 * grant and gives no permission. Permissions are decided here (SELECTION_VIEW or MATCHES_VIEW to list; SELECTION_MANAGE or
 * MATCHES_EDIT to assign or remove), each held through the section of EITHER of the match's teams (spec 035 reach); the
 * controller's annotation is only the entry gate.
 */
public interface ScorerAssignmentService {

    /** The match's scorers, active and ended, without email or phone. 404 for a match of another club. */
    List<ScorerAssignmentDto> list(Authentication authentication, UUID clubId, UUID matchId);

    /**
     * Assigns a person (found or created by email) as Match Scorer, invites or notifies them and keeps the assignment even if
     * the invitation cannot be sent. 400 invalid, 403 permission or reach, 404 match not in the club, 409 duplicate or
     * suspended, 429 over the invitation limit.
     */
    AddScorerResultDto add(Authentication authentication, UUID clubId, UUID matchId, AddScorerRequest request);

    /** Removes an assignment; access ends at once. 409 for the caller's own assignment, 404 for another club's. */
    void remove(Authentication authentication, UUID clubId, UUID assignmentId);
}
