package com.cricketlegend.dto;

/**
 * Per docs/specs/164, mirroring {@link AddAccessGrantResultDto}. {@code accountExisted}: the person already had an account.
 * {@code invitationSent}: a password invitation was sent. {@code invitationFailed}: the assignment was kept but the invitation
 * could not be sent.
 */
public record AddTeamManagerResultDto(
        TeamManagerAssignmentDto assignment, boolean accountExisted, boolean invitationSent, boolean invitationFailed) {}
