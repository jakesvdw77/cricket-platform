package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

/** docs/specs/164 rule 8: a junior's blank phone and email are filled once from the new main contact, never overwritten. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ParentContactDefaultsTest {

    @Mock private PlayerProfileRepository playerProfileRepository;
    @Mock private PersonRepository personRepository;

    private ParentContactDefaults defaults;
    private final UUID clubId = UUID.randomUUID();
    private Person parent;
    private Person junior;
    private PlayerProfile profile;

    @BeforeEach
    void setUp() {
        defaults = new ParentContactDefaults(playerProfileRepository, personRepository);
        parent = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("Parent").email("pat@example.com").build();
        junior = Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Smith")
                .dateOfBirth(LocalDate.now().minusYears(12)).build();
        profile = PlayerProfile.builder().id(UUID.randomUUID()).personId(junior.getId()).clubId(clubId).active(true).build();
        when(personRepository.findById(junior.getId())).thenReturn(Optional.of(junior));
        when(playerProfileRepository.findByPersonIdIn(List.of(junior.getId()))).thenReturn(List.of(profile));
    }

    @Test
    void savesTheGivenPhoneOnTheCallerAndCopiesPhoneAndEmailIntoABlankJuniorProfile() {
        defaults.onBecomingMain(parent, junior.getId(), clubId, " 082 555 0100 ");

        assertThat(parent.getPhone()).isEqualTo("082 555 0100");
        verify(personRepository).save(parent);
        assertThat(profile.getPhone()).isEqualTo("082 555 0100");
        assertThat(profile.getEmail()).isEqualTo("pat@example.com");
        verify(playerProfileRepository).save(profile);
    }

    @Test
    void neverOverwritesWhatTheClubOrAParentAlreadyEntered() {
        profile.setPhone("011 000 0000");
        profile.setEmail("club@example.com");

        defaults.onBecomingMain(parent, junior.getId(), clubId, "082 555 0100");

        assertThat(profile.getPhone()).isEqualTo("011 000 0000");
        assertThat(profile.getEmail()).isEqualTo("club@example.com");
        verify(playerProfileRepository, never()).save(any());
    }

    @Test
    void fillsOnlyTheFieldThatIsBlank() {
        profile.setEmail("club@example.com");

        defaults.onBecomingMain(parent, junior.getId(), clubId, "082 555 0100");

        assertThat(profile.getPhone()).isEqualTo("082 555 0100");
        assertThat(profile.getEmail()).isEqualTo("club@example.com");
    }

    @Test
    void copiesNothingForAnAdultPlayerButStillSavesThePhoneOnTheCaller() {
        junior.setDateOfBirth(LocalDate.now().minusYears(30));

        defaults.onBecomingMain(parent, junior.getId(), clubId, "082 555 0100");

        assertThat(parent.getPhone()).isEqualTo("082 555 0100");
        assertThat(profile.getPhone()).isNull();
        verify(playerProfileRepository, never()).save(any());
    }

    @Test
    void ignoresAProfileInAnotherClub() {
        profile.setClubId(UUID.randomUUID());

        defaults.onBecomingMain(parent, junior.getId(), clubId, "082 555 0100");

        assertThat(profile.getPhone()).isNull();
        verify(playerProfileRepository, never()).save(any());
    }

    @Test
    void aBlankPhoneGivenLeavesTheCallerUnchangedAndStillCopiesTheEmail() {
        defaults.onBecomingMain(parent, junior.getId(), clubId, "  ");

        assertThat(parent.getPhone()).isNull();
        verify(personRepository, never()).save(any());
        assertThat(profile.getPhone()).isNull();
        assertThat(profile.getEmail()).isEqualTo("pat@example.com");
    }

    @Test
    void asksForAPhoneOnlyForAJuniorWithNoPhoneWhoseContactHasNone() {
        assertThat(defaults.phoneWanted(parent, junior.getId(), clubId)).isTrue();
        assertThat(defaults.phoneWanted(null, junior.getId(), clubId)).isTrue();

        parent.setPhone("082 555 0100");
        assertThat(defaults.phoneWanted(parent, junior.getId(), clubId)).isFalse();

        parent.setPhone(null);
        profile.setPhone("011 000 0000");
        assertThat(defaults.phoneWanted(parent, junior.getId(), clubId)).isFalse();

        profile.setPhone(null);
        junior.setDateOfBirth(LocalDate.now().minusYears(30));
        assertThat(defaults.phoneWanted(parent, junior.getId(), clubId)).isFalse();
    }
}
