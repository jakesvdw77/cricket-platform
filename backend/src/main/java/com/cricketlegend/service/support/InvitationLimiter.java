package com.cricketlegend.service.support;

import com.cricketlegend.exception.LinkRateLimitedException;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * docs/specs/150 rule 10 and docs/specs/164 rule 10: one limit on the invitations a club sends in a day, counted over
 * access grants, team manager assignments and (docs/specs/165) Match Scorer assignments together, so "the same limit" is true for all.
 */
@Component
public class InvitationLimiter {

    private final RoleAssignmentRepository grantRepository;
    private final TeamManagerAssignmentRepository assignmentRepository;
    private final ScorerAssignmentRepository scorerRepository;
    private final int invitationsPerClubPerDay;

    public InvitationLimiter(
            RoleAssignmentRepository grantRepository,
            TeamManagerAssignmentRepository assignmentRepository,
            ScorerAssignmentRepository scorerRepository,
            @Value("${app.access.invitations-per-club-per-day:20}") int invitationsPerClubPerDay) {
        this.grantRepository = grantRepository;
        this.assignmentRepository = assignmentRepository;
        this.scorerRepository = scorerRepository;
        this.invitationsPerClubPerDay = invitationsPerClubPerDay;
    }

    /** Refuses with a 429 when the club has already sent its day's invitations. */
    public void assertWithinLimit(UUID clubId) {
        Instant since = Instant.now().minus(Duration.ofDays(1));
        long sent = grantRepository.countInvitationsSince(clubId, since)
                + assignmentRepository.countInvitationsSince(clubId, since)
                + scorerRepository.countInvitationsSince(clubId, since);
        if (sent >= invitationsPerClubPerDay) {
            throw new LinkRateLimitedException(3600);
        }
    }
}
