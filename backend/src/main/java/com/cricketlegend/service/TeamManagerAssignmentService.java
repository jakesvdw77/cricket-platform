package com.cricketlegend.service;

import com.cricketlegend.dto.AddTeamManagerRequest;
import com.cricketlegend.dto.AddTeamManagerResultDto;
import com.cricketlegend.dto.TeamManagerAssignmentDto;
import com.cricketlegend.dto.TeamManagerLeagueOptionDto;
import com.cricketlegend.dto.TeamManagerNotesDto;
import com.cricketlegend.dto.UpdateTeamManagerNotesRequest;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/164-team-manager.md, the manager side: who looks after a team, for a season, a league or one match. An assignment
 * is not a spec 150 grant and gives no permission. Permissions are decided here (SELECTION_VIEW to list; SELECTION_MANAGE for a
 * MATCH assignment, TEAMS_EDIT for a SEASON or LEAGUE one, each with section reach through the team); the controller's
 * annotation is only the entry gate.
 */
public interface TeamManagerAssignmentService {

    /** Active and ended assignments of a team, without email, phone or notes. 404 for a team of another club. */
    List<TeamManagerAssignmentDto> list(Authentication authentication, UUID clubId, UUID teamId);

    /**
     * The leagues the team plays in for a season, each with its league season id (null when the league has no dates row for
     * that season, so it cannot take a LEAGUE assignment). Needs Edit Team in the team's section; 404 for a team of another
     * club. Creates nothing.
     */
    List<TeamManagerLeagueOptionDto> leagueOptions(Authentication authentication, UUID clubId, UUID teamId, UUID seasonId);

    /** Rule 22: people this club has assigned before (club managers first, then people assigned before, at most 30 of those), for the Assign dialog's picker. Needs Select Team or Edit Team. */
    default List<com.cricketlegend.dto.TeamManagerPersonDto> recentPeople(Authentication authentication, UUID clubId) {
        return recentPeople(authentication, clubId, null);
    }

    /**
     * Rule 22, widened by docs/specs/165 rule 10: with a {@code matchId} the gate is the Match Scorer one (Select Team or Edit
     * Matches, held through the section of either side of the match; 404 for a match of another club) and the reach covers both
     * sides' sections. "Assigned Before" always includes people assigned as Match Scorer, within the caller's reach.
     */
    List<com.cricketlegend.dto.TeamManagerPersonDto> recentPeople(Authentication authentication, UUID clubId, UUID matchId);

    /**
     * "Notes Used Before" (docs/specs/164, owner 2026-12-05): the note bullets stored on this club's team manager assignments,
     * duplicates merged case-insensitively (newest spelling kept), notes of the given team first, then most recently used, then
     * most used, at most 50. Same gate and reach as {@link #recentPeople}. Text and the same-team flag only. 404 for a team of
     * another club.
     */
    List<com.cricketlegend.dto.RecentNoteDto> recentNotes(Authentication authentication, UUID clubId, UUID teamId);

    /**
     * Assigns a person (found or created by email) to the team, invites or notifies them and keeps the assignment even if the
     * invitation cannot be sent. 400 invalid, 403 permission or reach, 404 scope not in the club, 409 duplicate or suspended,
     * 429 over the invitation limit.
     */
    AddTeamManagerResultDto add(Authentication authentication, UUID clubId, UUID teamId, AddTeamManagerRequest request);

    /** The bullet notes of an assignment (rule 17), for the edit dialog. */
    TeamManagerNotesDto notes(Authentication authentication, UUID clubId, UUID assignmentId);

    /** Replaces the notes (an empty list clears them). 400 over the limits. */
    TeamManagerNotesDto updateNotes(
            Authentication authentication, UUID clubId, UUID assignmentId, UpdateTeamManagerNotesRequest request);

    /** Removes an assignment (rule 12); access ends at once. 409 for the caller's own assignment. */
    void remove(Authentication authentication, UUID clubId, UUID assignmentId);
}
