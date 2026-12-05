package com.cricketlegend.service.support;

import com.cricketlegend.exception.LinkRateLimitedException;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * docs/specs/150 rule 10 and docs/specs/164 rule 10: one limit on the invitations a club sends in a day, counted over
 * access grants and team manager assignments together, so "the same limit" is true for both.
 */
@Component
public class InvitationLimiter {

    private final RoleAssignmentRepository grantRepository;
    private final TeamManagerAssignmentRepository assignmentRepository;
    private final int invitationsPerClubPerDay;

    public InvitationLimiter(
            RoleAssignmentRepository grantRepository,
            TeamManagerAssignmentRepository assignmentRepository,
            @Value("${app.access.invitations-per-club-per-day:20}") int invitationsPerClubPerDay) {
        this.grantRepository = grantRepository;
        this.assignmentRepository = assignmentRepository;
        this.invitationsPerClubPerDay = invitationsPerClubPerDay;
    }

    /** Refuses with a 429 when the club has already sent its day's invitations. */
    public void assertWithinLimit(UUID clubId) {
        Instant since = Instant.now().minus(Duration.ofDays(1));
        long sent = grantRepository.countInvitationsSince(clubId, since)
                + assignmentRepository.countInvitationsSince(clubId, since);
        if (sent >= invitationsPerClubPerDay) {
            throw new LinkRateLimitedException(3600);
        }
    }
}
