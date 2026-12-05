package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cricketlegend.exception.ValidationException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

/** docs/specs/164 rule 17: notes are plain bullets, at most 10 of 200 characters, blanks dropped. Pure. */
class TeamManagerNotesTest {

    @Test
    void bulletsAreTrimmedBlanksDroppedAndInnerLineBreaksCollapsedIntoOneLineEach() {
        assertThat(TeamManagerNotes.toStored(Arrays.asList("  Meet at 8 ", "", "   ", null, "Toss\nat   9\r\nsharp")))
                .isEqualTo("Meet at 8\nToss at 9 sharp");
    }

    @Test
    void nothingLeftStoresNull() {
        assertThat(TeamManagerNotes.toStored(null)).isNull();
        assertThat(TeamManagerNotes.toStored(List.of())).isNull();
        assertThat(TeamManagerNotes.toStored(List.of(" ", "\n"))).isNull();
    }

    @Test
    void tenBulletsAndTwoHundredCharactersAreTheLimitsAndOneMoreIsRefused() {
        assertThat(TeamManagerNotes.fromStored(TeamManagerNotes.toStored(Collections.nCopies(10, "x".repeat(200))))).hasSize(10);

        assertThatThrownBy(() -> TeamManagerNotes.toStored(Collections.nCopies(11, "a"))).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> TeamManagerNotes.toStored(List.of("x".repeat(201)))).isInstanceOf(ValidationException.class);
    }

    @Test
    void blankLinesDoNotCountTowardsTheTenBulletLimitAndTheLengthIsCheckedAfterTrimming() {
        List<String> notes = new ArrayList<>(Collections.nCopies(10, "a"));
        notes.add("   ");
        assertThat(TeamManagerNotes.toStored(notes).split("\n")).hasSize(10);

        assertThat(TeamManagerNotes.toStored(List.of("  " + "x".repeat(200) + "  "))).hasSize(200);
    }

    @Test
    void fromStoredReturnsTheBulletsInOrderAndNothingForNullOrBlank() {
        assertThat(TeamManagerNotes.fromStored("one\ntwo\n\nthree")).containsExactly("one", "two", "three");
        assertThat(TeamManagerNotes.fromStored(null)).isEmpty();
        assertThat(TeamManagerNotes.fromStored("  ")).isEmpty();
        assertThat(TeamManagerNotes.fromStored("")).isEmpty();
    }

    @Test
    void storedNotesRoundTrip() {
        List<String> bullets = List.of("Where to meet", "The toss", "Umpires");

        assertThat(TeamManagerNotes.fromStored(TeamManagerNotes.toStored(bullets))).isEqualTo(bullets);
    }
}
