package com.cricketlegend.dto;

import com.cricketlegend.domain.PersonStatus;
import java.util.List;
import java.util.UUID;

/** Per docs/specs/016-keycloak-account-provisioning.md. */
public record MeAccessDto(
        UUID personId, // null if this login resolves to no Person at all (e.g. a
                        // platform_admin with no Person row — normal, not an error)
        PersonStatus personStatus, // null iff personId is null
        boolean platformAdmin,
        List<UUID> clubAdminClubIds,
        List<ProfileDto> profiles, // docs/specs/119: the chooser cards, additive
        List<MePermissionsDto> permissions, // docs/specs/150: what the caller may do per club, additive
        MeTeamManagerDto teamManager, // docs/specs/164: an active team manager assignment, additive
        MeScorerDto scorer, // docs/specs/165: an active Match Scorer assignment, additive
        int follows) {} // docs/specs/171: how many players the caller follows (active follower links), additive
