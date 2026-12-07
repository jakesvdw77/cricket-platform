package com.cricketlegend.service.support;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PlayerProfile;
import java.time.LocalDate;
import java.time.Period;

/**
 * A player the caller may act for (docs/specs/119): the caller's own verified record ({@code link} null) or a player
 * held through an ACTIVE person link. Internal to the services; never leaves the controller boundary.
 */
public record HeldPlayer(String key, Person caller, Person subject, PlayerProfile profile, PersonLink link) {

    private static final int ADULT_AGE = 18;

    public boolean self() {
        return link == null;
    }

    public boolean main() {
        return link != null && link.isMain();
    }

    /**
     * docs/specs/171: whether the caller may use one area. The own record (no link row) and the main contact are never
     * limited; any other link reads its five switches. A FOLLOWER link never becomes a HeldPlayer, so it is not handled
     * here and is refused outright if one ever reaches this method.
     */
    public boolean can(PlayerArea area) {
        if (link == null || link.isMain()) {
            return true;
        }
        if (link.getLevel() == PersonLinkLevel.FOLLOWER) {
            return false;
        }
        return switch (area) {
            case STATS_RESULTS -> link.isCanStatsResults();
            case SCHEDULE -> link.isCanSchedule();
            case AVAILABILITY -> link.isCanAvailability();
            case UPDATES -> link.isCanUpdates();
            case EDIT_PROFILE -> link.isCanEditProfile();
        };
    }

    public boolean canViewStatsResults() {
        return can(PlayerArea.STATS_RESULTS);
    }

    public boolean canViewSchedule() {
        return can(PlayerArea.SCHEDULE);
    }

    public boolean canAnswerAvailability() {
        return can(PlayerArea.AVAILABILITY);
    }

    public boolean canViewUpdates() {
        return can(PlayerArea.UPDATES);
    }

    public boolean canEditProfile() {
        return can(PlayerArea.EDIT_PROFILE);
    }

    /** True for the player's own login (a PLAYER-level link). */
    public boolean playerLevel() {
        return link != null && link.getLevel() == PersonLinkLevel.PLAYER;
    }

    /** Owner decision (slice 4): the same people who may change the medical aid details may change the date of birth. */
    public boolean canEditDateOfBirth() {
        return canEditMedical();
    }

    /** Whether this account may invite, hand over, or cancel invitations: the main agent or the adult player. */
    public boolean canManageAgents() {
        // docs/specs/171: a player's own login (PLAYER level) never invites or sets switches, whatever the age
        return !playerLevel() && canEditMedical();
    }

    /** Decision 20: the main agent and the adult player themselves (a missing date of birth counts as adult). */
    public boolean canEditMedical() {
        if (link != null && !playerLevel()) {
            return link.isMain();
        }
        // the own record and (docs/specs/171) the player's own login: the adult player only
        return subjectIsAdult();
    }

    /**
     * docs/specs/148 Decision 2: the club contact directory is for an adult player (their own record) and for any linked
     * account, main or not. A junior's own login (self under 18) never sees it.
     */
    public boolean canSeeClubDirectory() {
        return (link != null && !playerLevel()) || subjectIsAdult();
    }

    /** The one adult rule: 18 or more, a missing date of birth counts as adult. */
    private boolean subjectIsAdult() {
        LocalDate dob = subject.getDateOfBirth();
        return dob == null || Period.between(dob, LocalDate.now()).getYears() >= ADULT_AGE;
    }
}
