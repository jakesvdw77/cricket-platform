package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.TeamManagerContactDto;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** docs/specs/164 rule 8: which numbers a team manager may call, as a table. Pure. */
class TeamManagerContactsTest {

    private static final LocalDate TODAY = LocalDate.of(2031, 6, 1);

    private static Person person(LocalDate dob, String ownPhone) {
        return Person.builder().firstName("Sam").lastName("Smith").dateOfBirth(dob).phone(ownPhone).email("sam@private.test").build();
    }

    private static PlayerProfile profile(String phone, String altName, String altPhone) {
        return PlayerProfile.builder().phone(phone).altContactName(altName).altContactPhone(altPhone).build();
    }

    @Test
    void anAdultGetsTheirOwnProfileNumberLabelledPlayer() {
        List<TeamManagerContactDto> contacts = TeamManagerContacts.of(
                profile("0821111111", "Mum", "0832222222"), person(LocalDate.of(1990, 1, 1), null), TODAY);

        assertThat(contacts).containsExactly(new TeamManagerContactDto("Player", "0821111111"));
    }

    @Test
    void anAdultWithNoProfileNumberFallsBackToThePersonsNumberAndNeverToTheAlternateContact() {
        assertThat(TeamManagerContacts.of(profile(null, "Mum", "0832222222"), person(LocalDate.of(1990, 1, 1), "0849999999"), TODAY))
                .containsExactly(new TeamManagerContactDto("Player", "0849999999"));
        assertThat(TeamManagerContacts.of(profile("  ", "Mum", "0832222222"), person(LocalDate.of(1990, 1, 1), "0849999999"), TODAY))
                .containsExactly(new TeamManagerContactDto("Player", "0849999999"));
        assertThat(TeamManagerContacts.of(profile(null, "Mum", "0832222222"), person(LocalDate.of(1990, 1, 1), null), TODAY)).isEmpty();
    }

    @Test
    void aPersonWithNoDateOfBirthCountsAsAnAdult() {
        assertThat(TeamManagerContacts.of(profile("0821111111", "Mum", "0832222222"), person(null, null), TODAY))
                .containsExactly(new TeamManagerContactDto("Player", "0821111111"));
    }

    @Test
    void aJuniorGetsTheParentOrGuardianNumbersAndNeverTheirOwnPersonNumber() {
        List<TeamManagerContactDto> contacts = TeamManagerContacts.of(
                profile("0821111111", "Karen Smith", "0832222222"), person(LocalDate.of(2019, 6, 2), "0775555555"), TODAY);

        assertThat(contacts).containsExactly(
                new TeamManagerContactDto("Parent or guardian", "0821111111"),
                new TeamManagerContactDto("Karen Smith", "0832222222"));
        assertThat(contacts).extracting(TeamManagerContactDto::phone).doesNotContain("0775555555");
    }

    @Test
    void aSecondContactWithNoNameIsLabelledSecondContactAndMissingNumbersAreOmitted() {
        assertThat(TeamManagerContacts.of(profile("0821111111", " ", "0832222222"), person(LocalDate.of(2019, 6, 2), null), TODAY))
                .containsExactly(new TeamManagerContactDto("Parent or guardian", "0821111111"),
                        new TeamManagerContactDto("Second contact", "0832222222"));
        assertThat(TeamManagerContacts.of(profile(null, "Karen", null), person(LocalDate.of(2019, 6, 2), "0775555555"), TODAY)).isEmpty();
        assertThat(TeamManagerContacts.of(profile("", null, "0832222222"), person(LocalDate.of(2019, 6, 2), null), TODAY))
                .containsExactly(new TeamManagerContactDto("Second contact", "0832222222"));
    }

    @Test
    void theEighteenthBirthdayTurnsAJuniorIntoAnAdult() {
        // 18 on 1 June 2031: the day before the birthday the player is still a junior, on the day an adult.
        assertThat(TeamManagerContacts.of(profile("0821111111", "Mum", "0832222222"), person(LocalDate.of(2013, 6, 2), null), TODAY))
                .extracting(TeamManagerContactDto::label).containsExactly("Parent or guardian", "Mum");
        assertThat(TeamManagerContacts.of(profile("0821111111", "Mum", "0832222222"), person(LocalDate.of(2013, 6, 1), null), TODAY))
                .extracting(TeamManagerContactDto::label).containsExactly("Player");
    }

    @Test
    void numbersAreTrimmedAndNoProfileMeansNoContacts() {
        assertThat(TeamManagerContacts.of(profile(" 0821111111 ", null, null), person(LocalDate.of(1990, 1, 1), null), TODAY))
                .extracting(TeamManagerContactDto::phone).containsExactly("0821111111");
        assertThat(TeamManagerContacts.of(null, person(null, null), TODAY)).isEmpty();
    }

    @Test
    void aContactCarriesOnlyALabelAndANumber() {
        assertThat(TeamManagerContactDto.class.getRecordComponents()).extracting(c -> c.getName()).containsExactly("label", "phone");
    }
}
