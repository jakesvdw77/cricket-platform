package com.cricketlegend.controller;

import com.cricketlegend.dto.AddTeamManagerRequest;
import com.cricketlegend.dto.AddTeamManagerResultDto;
import com.cricketlegend.dto.TeamManagerAssignmentDto;
import com.cricketlegend.dto.TeamManagerLeagueOptionDto;
import com.cricketlegend.dto.TeamManagerNotesDto;
import com.cricketlegend.dto.UpdateTeamManagerNotesRequest;
import com.cricketlegend.service.TeamManagerAssignmentService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/164-team-manager.md, manager side. The annotations are the entry gate only: the exact permission depends on the
 * team's section and, for a change, on the assignment's kind (SELECTION_MANAGE for a match, TEAMS_EDIT for a season or
 * league), so the service asserts it with section reach (docs/specs/150, 035). A login with no grant at the club never passes.
 */
@RestController
@RequestMapping("/api/v1/manage/clubs/{clubId}")
public class TeamManagerAssignmentController {

    private static final String VIEW =
            "@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).SELECTION_VIEW)";
    private static final String ANY_GRANT = "@access.hasAnyGrant(authentication, #clubId)";

    private final TeamManagerAssignmentService assignmentService;

    TeamManagerAssignmentController(TeamManagerAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PreAuthorize(VIEW)
    @GetMapping("/teams/{teamId}/team-managers")
    ResponseEntity<List<TeamManagerAssignmentDto>> list(
            Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID teamId) {
        return ResponseEntity.ok(assignmentService.list(authentication, clubId, teamId));
    }

    @PreAuthorize(ANY_GRANT)
    @GetMapping("/teams/{teamId}/team-manager-league-options")
    ResponseEntity<List<TeamManagerLeagueOptionDto>> leagueOptions(
            Authentication authentication,
            @PathVariable UUID clubId,
            @PathVariable UUID teamId,
            @RequestParam UUID seasonId) {
        return ResponseEntity.ok(assignmentService.leagueOptions(authentication, clubId, teamId, seasonId));
    }

    @PreAuthorize(ANY_GRANT)
    @GetMapping("/team-managers/recent-people")
    ResponseEntity<List<com.cricketlegend.dto.TeamManagerPersonDto>> recentPeople(
            Authentication authentication, @PathVariable UUID clubId, @RequestParam(required = false) UUID matchId) {
        return ResponseEntity.ok(assignmentService.recentPeople(authentication, clubId, matchId));
    }

    @PreAuthorize(ANY_GRANT)
    @GetMapping("/team-managers/recent-notes")
    ResponseEntity<List<com.cricketlegend.dto.RecentNoteDto>> recentNotes(
            Authentication authentication, @PathVariable UUID clubId, @RequestParam(required = false) UUID teamId) {
        return ResponseEntity.ok(assignmentService.recentNotes(authentication, clubId, teamId));
    }

    @PreAuthorize(ANY_GRANT)
    @PostMapping("/teams/{teamId}/team-managers")
    ResponseEntity<AddTeamManagerResultDto> add(
            Authentication authentication,
            @PathVariable UUID clubId,
            @PathVariable UUID teamId,
            @Valid @RequestBody AddTeamManagerRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(assignmentService.add(authentication, clubId, teamId, request));
    }

    @PreAuthorize(ANY_GRANT)
    @PatchMapping("/team-managers/{assignmentId}")
    ResponseEntity<TeamManagerNotesDto> updateNotes(
            Authentication authentication,
            @PathVariable UUID clubId,
            @PathVariable UUID assignmentId,
            @Valid @RequestBody UpdateTeamManagerNotesRequest request) {
        return ResponseEntity.ok(assignmentService.updateNotes(authentication, clubId, assignmentId, request));
    }

    @PreAuthorize(ANY_GRANT)
    @GetMapping("/team-managers/{assignmentId}/notes")
    ResponseEntity<TeamManagerNotesDto> notes(
            Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID assignmentId) {
        // the notes are for the assigned person and the people who can assign: never cached
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate())
                .body(assignmentService.notes(authentication, clubId, assignmentId));
    }

    @PreAuthorize(ANY_GRANT)
    @DeleteMapping("/team-managers/{assignmentId}")
    ResponseEntity<Void> remove(Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID assignmentId) {
        assignmentService.remove(authentication, clubId, assignmentId);
        return ResponseEntity.noContent().build();
    }
}
