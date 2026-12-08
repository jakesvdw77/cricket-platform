package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.exception.ValidationException;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** docs/specs/171 Test Plan, unit tier: the one place a level and an optional preset become the five switches. */
class LinkPresetsTest {

    @Test
    void adultMeansEighteenOrMoreAndAMissingDateOfBirthCountsAsAdult() {
        assertThat(LinkPresets.adult(null)).isTrue();
        assertThat(LinkPresets.adult(LocalDate.now().minusYears(18))).isTrue();
        assertThat(LinkPresets.adult(LocalDate.now().minusYears(18).plusDays(1))).isFalse();
        assertThat(LinkPresets.adult(LocalDate.now().minusYears(12))).isFalse();
    }

    @Test
    void aContactDefaultsToTheContactPresetAndRefusesAPlayerPreset() {
        assertThat(LinkPresets.resolve(PersonLinkLevel.CONTACT, null, true)).isEqualTo(LinkPreset.CONTACT);
        assertThat(LinkPresets.resolve(PersonLinkLevel.CONTACT, LinkPreset.CONTACT, false)).isEqualTo(LinkPreset.CONTACT);
        assertThatThrownBy(() -> LinkPresets.resolve(PersonLinkLevel.CONTACT, LinkPreset.PLAYER_JUNIOR, false))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> LinkPresets.resolve(PersonLinkLevel.CONTACT, LinkPreset.PLAYER_ADULT, true))
                .isInstanceOf(ValidationException.class);
    }

    @Test
    void aPlayerLoginDefaultsByAgeAndTakesAnExplicitPlayerPresetEitherWay() {
        assertThat(LinkPresets.resolve(PersonLinkLevel.PLAYER, null, false)).isEqualTo(LinkPreset.PLAYER_JUNIOR);
        assertThat(LinkPresets.resolve(PersonLinkLevel.PLAYER, null, true)).isEqualTo(LinkPreset.PLAYER_ADULT);
        assertThat(LinkPresets.resolve(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_ADULT, false)).isEqualTo(LinkPreset.PLAYER_ADULT);
        assertThat(LinkPresets.resolve(PersonLinkLevel.PLAYER, LinkPreset.PLAYER_JUNIOR, true)).isEqualTo(LinkPreset.PLAYER_JUNIOR);
        assertThatThrownBy(() -> LinkPresets.resolve(PersonLinkLevel.PLAYER, LinkPreset.CONTACT, false))
                .isInstanceOf(ValidationException.class);
    }

    @Test
    void aFollowerHasNoPreset() {
        assertThatThrownBy(() -> LinkPresets.resolve(PersonLinkLevel.FOLLOWER, null, true)).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> LinkPresets.resolve(PersonLinkLevel.FOLLOWER, LinkPreset.CONTACT, true))
                .isInstanceOf(ValidationException.class);
    }

    @Test
    void applyWritesTheFiveSwitchesOfEachPreset() {
        assertThat(switches(LinkPreset.CONTACT)).containsExactly(true, true, true, true, true);
        assertThat(switches(LinkPreset.PLAYER_ADULT)).containsExactly(true, true, true, true, true);
        // stats and results, schedule, availability, updates, edit profile
        assertThat(switches(LinkPreset.PLAYER_JUNIOR)).containsExactly(true, true, false, true, false);
    }

    @Test
    void applyOverwritesSwitchesAlreadySet() {
        PersonLink link = PersonLink.builder().canAvailability(false).canEditProfile(false).canSchedule(false).build();

        LinkPresets.apply(link, LinkPreset.CONTACT);

        assertThat(link.isCanAvailability() && link.isCanEditProfile() && link.isCanSchedule()).isTrue();
    }

    @Test
    void applyFollowerKeepsStatsAndResultsOnlyWhateverWasThereBefore() {
        PersonLink link = PersonLink.builder().build();

        LinkPresets.applyFollower(link);

        assertThat(link.isCanStatsResults()).isTrue();
        assertThat(link.isCanSchedule() || link.isCanAvailability() || link.isCanUpdates() || link.isCanEditProfile()).isFalse();
    }

    private static Boolean[] switches(LinkPreset preset) {
        PersonLink link = PersonLink.builder().build();
        LinkPresets.apply(link, preset);
        return new Boolean[] {link.isCanStatsResults(), link.isCanSchedule(), link.isCanAvailability(), link.isCanUpdates(),
            link.isCanEditProfile()};
    }
}
