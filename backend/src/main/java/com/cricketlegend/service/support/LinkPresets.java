package com.cricketlegend.service.support;

import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.exception.ValidationException;
import java.time.LocalDate;
import java.time.Period;

/**
 * docs/specs/171: the one place a level and an optional preset become the five switches on a new link. Used by the
 * invitation path ({@link LinkInvitations}) and by a club manager's approval of a link request.
 */
public final class LinkPresets {

    private static final int ADULT_AGE = 18;

    private LinkPresets() {}

    /** True for 18 or more; a missing date of birth counts as adult (the same rule as {@link HeldPlayer}). */
    public static boolean adult(LocalDate dateOfBirth) {
        return dateOfBirth == null || Period.between(dateOfBirth, LocalDate.now()).getYears() >= ADULT_AGE;
    }

    /**
     * The preset to apply: the requested one if it suits the level (400 otherwise), else the level's default. A PLAYER
     * link defaults to the junior preset for a player under 18 and the adult preset otherwise. A FOLLOWER has no preset.
     */
    public static LinkPreset resolve(PersonLinkLevel level, LinkPreset requested, boolean subjectAdult) {
        return switch (level) {
            case CONTACT -> {
                if (requested != null && requested != LinkPreset.CONTACT) {
                    throw new ValidationException("A contact starts with every switch on.");
                }
                yield LinkPreset.CONTACT;
            }
            case PLAYER -> {
                if (requested == LinkPreset.CONTACT) {
                    throw new ValidationException("Choose the junior or the adult starting switches for the player's own login.");
                }
                yield requested != null ? requested : subjectAdult ? LinkPreset.PLAYER_ADULT : LinkPreset.PLAYER_JUNIOR;
            }
            // a follower has no preset and is never made here: only the follow invitation (applyFollower) creates one
            case FOLLOWER -> throw new ValidationException("Invite a follower with a follow invitation instead.");
        };
    }

    /** A follower holds statistics and results only; the schema's ck_person_link_follower insists every other switch is off. */
    public static void applyFollower(PersonLink link) {
        link.setCanStatsResults(true);
        link.setCanSchedule(false);
        link.setCanUpdates(false);
        link.setCanAvailability(false);
        link.setCanEditProfile(false);
    }

    /** Writes the preset's five switches onto the link. */
    public static void apply(PersonLink link, LinkPreset preset) {
        boolean junior = preset == LinkPreset.PLAYER_JUNIOR;
        link.setCanStatsResults(true);
        link.setCanSchedule(true);
        link.setCanUpdates(true);
        link.setCanAvailability(!junior);
        link.setCanEditProfile(!junior);
    }
}
