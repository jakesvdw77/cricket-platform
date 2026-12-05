package com.cricketlegend.controller;

import com.cricketlegend.dto.AddScorerRequest;
import com.cricketlegend.dto.AddScorerResultDto;
import com.cricketlegend.dto.ScorerAssignmentDto;
import com.cricketlegend.service.ScorerAssignmentService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/165-scorer-role.md, manager side. The annotation is the entry gate only: the exact permission (SELECTION_VIEW or
 * MATCHES_VIEW to read, SELECTION_MANAGE or MATCHES_EDIT to change) is held through the section of either of the match's teams, so
 * the service asserts it with section reach (docs/specs/150, 035). A login with no grant at the club never passes.
 */
@RestController
@RequestMapping("/api/v1/manage/clubs/{clubId}")
public class ScorerAssignmentController {

    private static final String ANY_GRANT = "@access.hasAnyGrant(authentication, #clubId)";

    private final ScorerAssignmentService assignmentService;

    ScorerAssignmentController(ScorerAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PreAuthorize(ANY_GRANT)
    @GetMapping("/matches/{matchId}/scorers")
    ResponseEntity<List<ScorerAssignmentDto>> list(
            Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID matchId) {
        return ResponseEntity.ok(assignmentService.list(authentication, clubId, matchId));
    }

    @PreAuthorize(ANY_GRANT)
    @PostMapping("/matches/{matchId}/scorers")
    ResponseEntity<AddScorerResultDto> add(
            Authentication authentication,
            @PathVariable UUID clubId,
            @PathVariable UUID matchId,
            @Valid @RequestBody AddScorerRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(assignmentService.add(authentication, clubId, matchId, request));
    }

    @PreAuthorize(ANY_GRANT)
    @DeleteMapping("/scorers/{assignmentId}")
    ResponseEntity<Void> remove(Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID assignmentId) {
        assignmentService.remove(authentication, clubId, assignmentId);
        return ResponseEntity.noContent().build();
    }
}
