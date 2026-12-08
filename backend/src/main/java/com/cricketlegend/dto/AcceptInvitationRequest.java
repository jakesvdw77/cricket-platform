package com.cricketlegend.dto;

import jakarta.validation.constraints.Size;

/**
 * docs/specs/164 rule 8: the optional body of accepting an invitation. {@code phone} is the accepting person's own number, so a
 * junior's team manager can reach the parent on match day; it is kept on their account and copied into the junior's blank phone.
 */
public record AcceptInvitationRequest(@Size(max = 50) String phone) {}
