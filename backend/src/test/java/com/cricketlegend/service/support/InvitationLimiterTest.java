package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cricketlegend.exception.LinkRateLimitedException;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** docs/specs/150 rule 10 and 164 rule 10: one daily limit per club, counted over grants and assignments together. */
class InvitationLimiterTest {

    private final RoleAssignmentRepository grants = mock(RoleAssignmentRepository.class);
    private final TeamManagerAssignmentRepository assignments = mock(TeamManagerAssignmentRepository.class);
    private final UUID clubId = UUID.randomUUID();
    private final com.cricketlegend.repository.ScorerAssignmentRepository scorers =
            mock(com.cricketlegend.repository.ScorerAssignmentRepository.class);
    private final InvitationLimiter limiter = new InvitationLimiter(grants, assignments, scorers, 20);

    private void counts(long grantCount, long assignmentCount) {
        when(grants.countInvitationsSince(eq(clubId), any(Instant.class))).thenReturn(grantCount);
        when(assignments.countInvitationsSince(eq(clubId), any(Instant.class))).thenReturn(assignmentCount);
    }

    @Test
    void underTheLimitPasses() {
        counts(10, 9);

        assertThatCode(() -> limiter.assertWithinLimit(clubId)).doesNotThrowAnyException();
    }

    @Test
    void grantsAndAssignmentsAreAddedTogetherSoTwentyInTotalIsRefused() {
        counts(12, 8);

        assertThatThrownBy(() -> limiter.assertWithinLimit(clubId)).isInstanceOf(LinkRateLimitedException.class);
    }

    @Test
    void twentyFromGrantsAloneIsRefused() {
        counts(20, 0);

        assertThatThrownBy(() -> limiter.assertWithinLimit(clubId)).isInstanceOf(LinkRateLimitedException.class);
    }

    @Test
    void twentyFromAssignmentsAloneIsRefused() {
        counts(0, 20);

        assertThatThrownBy(() -> limiter.assertWithinLimit(clubId)).isInstanceOf(LinkRateLimitedException.class);
    }

    @Test
    void nineteenInTotalStillPasses() {
        counts(15, 4);

        assertThatCode(() -> limiter.assertWithinLimit(clubId)).doesNotThrowAnyException();
    }

    @Test
    void theLimitIsPerClubSoAnotherClubsCountDoesNotApply() {
        UUID other = UUID.randomUUID();
        counts(0, 0);
        when(grants.countInvitationsSince(eq(other), any(Instant.class))).thenReturn(25L);

        assertThatCode(() -> limiter.assertWithinLimit(clubId)).doesNotThrowAnyException();
        assertThatThrownBy(() -> limiter.assertWithinLimit(other)).isInstanceOf(LinkRateLimitedException.class);
    }

    // docs/specs/165 rule 9: Match Scorer invitations count against the same daily limit

    @Test
    void scorerInvitationsAreAddedToTheSameCounter() {
        counts(10, 5);
        when(scorers.countInvitationsSince(eq(clubId), any(Instant.class))).thenReturn(5L);

        assertThatThrownBy(() -> limiter.assertWithinLimit(clubId)).isInstanceOf(LinkRateLimitedException.class);
    }

    @Test
    void twentyFromScorersAloneIsRefusedAndNineteenInTotalPasses() {
        counts(0, 0);
        when(scorers.countInvitationsSince(eq(clubId), any(Instant.class))).thenReturn(20L);
        assertThatThrownBy(() -> limiter.assertWithinLimit(clubId)).isInstanceOf(LinkRateLimitedException.class);

        counts(10, 5);
        when(scorers.countInvitationsSince(eq(clubId), any(Instant.class))).thenReturn(4L);
        assertThatCode(() -> limiter.assertWithinLimit(clubId)).doesNotThrowAnyException();
    }
}
