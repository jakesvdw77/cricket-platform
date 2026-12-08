package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PlayerProfile;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/**
 * docs/specs/171 Test Plan, unit tier: what a held player lets the caller do. Every area, level, switch and preset; the adult
 * player's own record is unchanged; the main contact is never limited; the player's own login (PLAYER level) sees the club
 * directory, medical and manage rules of its own age, not of a contact.
 */
class HeldPlayerCapabilityTest {

    private static final LocalDate JUNIOR = LocalDate.now().minusYears(12);
    private static final LocalDate ADULT = LocalDate.now().minusYears(30);

    private static Person person(LocalDate dob) {
        return Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Smith").dateOfBirth(dob).build();
    }

    private static HeldPlayer held(Person subject, PersonLink link) {
        PlayerProfile profile = PlayerProfile.builder().id(UUID.randomUUID()).personId(subject.getId()).clubId(UUID.randomUUID()).build();
        return new HeldPlayer(link == null ? "self:" + profile.getId() : "link", Person.builder().id(UUID.randomUUID()).build(), subject, profile, link);
    }

    private static PersonLink link(PersonLinkLevel level, boolean main, boolean stats, boolean schedule, boolean availability,
            boolean updates, boolean edit) {
        return PersonLink.builder().id(UUID.randomUUID()).level(level).main(main).canStatsResults(stats).canSchedule(schedule)
                .canAvailability(availability).canUpdates(updates).canEditProfile(edit).build();
    }

    private static PersonLink withPreset(PersonLinkLevel level, LinkPreset preset) {
        PersonLink link = PersonLink.builder().id(UUID.randomUUID()).level(level).build();
        LinkPresets.apply(link, preset);
        return link;
    }

    @Test
    void theOwnRecordIsNeverLimitedInAnyArea() {
        HeldPlayer self = held(person(ADULT), null);

        for (PlayerArea area : PlayerArea.values()) {
            assertThat(self.can(area)).as(area.name()).isTrue();
        }
        assertThat(self.self()).isTrue();
        assertThat(self.playerLevel()).isFalse();
        assertThat(self.canSeeClubDirectory()).isTrue();
        assertThat(self.canEditMedical()).isTrue();
        assertThat(self.canManageAgents()).isTrue();
        assertThat(self.canEditDateOfBirth()).isTrue();
    }

    @Test
    void aJuniorsOwnRecordKeepsTodaysRules() {
        HeldPlayer self = held(person(JUNIOR), null);

        assertThat(self.canSeeClubDirectory()).isFalse();
        assertThat(self.canEditMedical()).isFalse();
        assertThat(self.canManageAgents()).isFalse();
        for (PlayerArea area : PlayerArea.values()) {
            assertThat(self.can(area)).isTrue();
        }
    }

    @ParameterizedTest
    @EnumSource(PlayerArea.class)
    void theMainContactIsNeverLimitedEvenWithEverySwitchOff(PlayerArea area) {
        HeldPlayer main = held(person(JUNIOR), link(PersonLinkLevel.CONTACT, true, false, false, false, false, false));

        assertThat(main.can(area)).isTrue();
        assertThat(main.main()).isTrue();
        assertThat(main.canManageAgents()).isTrue();
        assertThat(main.canEditMedical()).isTrue();
        assertThat(main.canSeeClubDirectory()).isTrue();
    }

    @Test
    void aContactReadsExactlyOneSwitchPerArea() {
        for (PlayerArea on : PlayerArea.values()) {
            // all off except one: only that one area is open
            PersonLink link = link(PersonLinkLevel.CONTACT, false, on == PlayerArea.STATS_RESULTS, on == PlayerArea.SCHEDULE,
                    on == PlayerArea.AVAILABILITY, on == PlayerArea.UPDATES, on == PlayerArea.EDIT_PROFILE);
            HeldPlayer held = held(person(JUNIOR), link);
            for (PlayerArea area : PlayerArea.values()) {
                assertThat(held.can(area)).as("only " + on + " is on, asking " + area).isEqualTo(area == on);
            }
            // and one off: every other is open
            PersonLink inverse = link(PersonLinkLevel.CONTACT, false, on != PlayerArea.STATS_RESULTS, on != PlayerArea.SCHEDULE,
                    on != PlayerArea.AVAILABILITY, on != PlayerArea.UPDATES, on != PlayerArea.EDIT_PROFILE);
            HeldPlayer heldInverse = held(person(JUNIOR), inverse);
            for (PlayerArea area : PlayerArea.values()) {
                assertThat(heldInverse.can(area)).as("only " + on + " is off, asking " + area).isEqualTo(area != on);
            }
        }
    }

    @Test
    void theNamedCapabilityMethodsFollowTheirSwitch() {
        HeldPlayer held = held(person(JUNIOR), link(PersonLinkLevel.CONTACT, false, true, false, true, false, true));

        assertThat(held.canViewStatsResults()).isTrue();
        assertThat(held.canViewSchedule()).isFalse();
        assertThat(held.canAnswerAvailability()).isTrue();
        assertThat(held.canViewUpdates()).isFalse();
        assertThat(held.canEditProfile()).isTrue();
    }

    @Test
    void aContactPresetHasEverySwitchOn() {
        HeldPlayer held = held(person(JUNIOR), withPreset(PersonLinkLevel.CONTACT, LinkPreset.CONTACT));

        for (PlayerArea area : PlayerArea.values()) {
            assertThat(held.can(area)).isTrue();
        }
    }

    @Test
    void theJuniorPlayerPresetKeepsStatsScheduleAndUpdatesAndSwitchesAvailabilityAndEditOff() {
        HeldPlayer held = held(person(JUNIOR), withPreset(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_JUNIOR));

        assertThat(held.can(PlayerArea.STATS_RESULTS)).isTrue();
        assertThat(held.can(PlayerArea.SCHEDULE)).isTrue();
        assertThat(held.can(PlayerArea.UPDATES)).isTrue();
        assertThat(held.can(PlayerArea.AVAILABILITY)).isFalse();
        assertThat(held.can(PlayerArea.EDIT_PROFILE)).isFalse();
    }

    @Test
    void theAdultPlayerPresetHasEverySwitchOn() {
        HeldPlayer held = held(person(ADULT), withPreset(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_ADULT));

        for (PlayerArea area : PlayerArea.values()) {
            assertThat(held.can(area)).isTrue();
        }
    }

    @Test
    void aFollowerIsNeverAllowedAnyAreaOnAPlayerRoute() {
        HeldPlayer follower = held(person(ADULT), link(PersonLinkLevel.FOLLOWER, false, true, false, false, false, false));

        for (PlayerArea area : PlayerArea.values()) {
            assertThat(follower.can(area)).as(area.name()).isFalse();
        }
    }

    @Test
    void aJuniorsOwnLoginHasNoDirectoryNoMedicalAndNoManageRights() {
        HeldPlayer player = held(person(JUNIOR), withPreset(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_JUNIOR));

        assertThat(player.playerLevel()).isTrue();
        assertThat(player.main()).isFalse();
        assertThat(player.canSeeClubDirectory()).isFalse();
        assertThat(player.canEditMedical()).isFalse();
        assertThat(player.canEditDateOfBirth()).isFalse();
        assertThat(player.canManageAgents()).isFalse();
    }

    @Test
    void anAdultsOwnLoginSeesTheDirectoryAndEditsMedicalButNeverManagesContacts() {
        HeldPlayer player = held(person(ADULT), withPreset(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_ADULT));

        assertThat(player.canSeeClubDirectory()).isTrue();
        assertThat(player.canEditMedical()).isTrue();
        assertThat(player.canEditDateOfBirth()).isTrue();
        assertThat(player.canManageAgents()).as("a player's own login never invites or sets switches").isFalse();
    }

    @Test
    void aMissingDateOfBirthCountsAsAdult() {
        HeldPlayer player = held(person(null), withPreset(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_ADULT));

        assertThat(player.canSeeClubDirectory()).isTrue();
        assertThat(player.canEditMedical()).isTrue();
    }

    @Test
    void anotherContactSeesTheDirectoryButCannotEditMedicalOrManage() {
        HeldPlayer other = held(person(JUNIOR), link(PersonLinkLevel.CONTACT, false, true, true, true, true, true));

        assertThat(other.canSeeClubDirectory()).isTrue();
        assertThat(other.canEditMedical()).isFalse();
        assertThat(other.canEditDateOfBirth()).isFalse();
        assertThat(other.canManageAgents()).isFalse();
    }
}
