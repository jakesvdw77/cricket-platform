package com.cricketlegend.service.support;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.TeamManagerContactDto;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * docs/specs/164 rule 8, pure: the numbers a team manager may call for one player. A junior (under 18 from the date of birth,
 * the rule {@link PlayerDisplayName#isJunior} already holds; no date of birth counts as an adult) gets the parent or guardian's
 * numbers held on the player's profile, never their own. An adult gets their own number. A missing number is omitted. Nothing
 * else about the person (email, date of birth, address, medical detail) ever leaves this class.
 */
public final class TeamManagerContacts {

    public static final String PARENT_LABEL = "Parent or guardian";
    public static final String PLAYER_LABEL = "Player";
    public static final String ALT_FALLBACK_LABEL = "Second contact";

    private TeamManagerContacts() {}

    public static List<TeamManagerContactDto> of(PlayerProfile profile, Person person, LocalDate today) {
        List<TeamManagerContactDto> contacts = new ArrayList<>();
        if (profile == null) {
            return contacts;
        }
        boolean junior = person != null && PlayerDisplayName.isJunior(person.getDateOfBirth(), today);
        if (junior) {
            add(contacts, PARENT_LABEL, profile.getPhone());
            String alt = profile.getAltContactName() == null ? "" : profile.getAltContactName().trim();
            add(contacts, alt.isEmpty() ? ALT_FALLBACK_LABEL : alt, profile.getAltContactPhone());
        } else {
            String own = blank(profile.getPhone()) && person != null ? person.getPhone() : profile.getPhone();
            add(contacts, PLAYER_LABEL, own);
        }
        return contacts;
    }

    private static void add(List<TeamManagerContactDto> contacts, String label, String phone) {
        if (!blank(phone)) {
            contacts.add(new TeamManagerContactDto(label, phone.trim()));
        }
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
