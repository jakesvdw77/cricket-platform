package com.cricketlegend.dto;

/**
 * docs/specs/165, mirroring {@link AddTeamManagerResultDto}. {@code accountExisted}: the person already had an account.
 * {@code invitationSent}: a password invitation was sent. {@code invitationFailed}: the assignment was kept but the invitation
 * could not be sent.
 */
public record AddScorerResultDto(
        ScorerAssignmentDto assignment, boolean accountExisted, boolean invitationSent, boolean invitationFailed) {}
