package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.domain.TeamManagerKind;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** docs/specs/164 rule 3: the active window of an assignment, as a table. Pure, no clock of its own. */
class TeamManagerWindowTest {

    private static final Instant START = Instant.parse("2031-06-01T12:00:00Z");

    private static TeamManagerWindow.Result match(boolean matchActive, int hours, Instant now) {
        return TeamManagerWindow.evaluate(TeamManagerKind.MATCH, START, matchActive, hours, null, now);
    }

    @ParameterizedTest(name = "{0} hours: active until start plus {0} hours")
    @CsvSource({"1", "24", "48", "168"})
    void aMatchAssignmentEndsAtTheStartPlusTheClubHours(int hours) {
        Instant until = START.plus(Duration.ofHours(hours));

        assertThat(match(true, hours, START.minus(Duration.ofDays(30))).active()).isTrue(); // before the match: open from creation
        assertThat(match(true, hours, START).active()).isTrue();
        assertThat(match(true, hours, until.minusSeconds(1)).active()).isTrue();
        assertThat(match(true, hours, until).active()).isFalse(); // the instant it ends is already ended
        assertThat(match(true, hours, until.plusSeconds(1)).active()).isFalse();
        assertThat(match(true, hours, until.minusSeconds(1)).activeUntil()).isEqualTo(until);
    }

    @Test
    void theBoundaryHoursOneAndOneHundredAndSixtyEightAreDifferentWindows() {
        Instant now = START.plus(Duration.ofHours(2));

        assertThat(match(true, 1, now).active()).isFalse();
        assertThat(match(true, 168, now).active()).isTrue();
        assertThat(match(true, 168, START.plus(Duration.ofDays(7)).minusSeconds(1)).active()).isTrue();
        assertThat(match(true, 168, START.plus(Duration.ofDays(7))).active()).isFalse();
    }

    @Test
    void changingTheClubHoursChangesTheResultForTheSameMatchAndNow() {
        Instant now = START.plus(Duration.ofHours(30));

        assertThat(match(true, 24, now).active()).isFalse();
        assertThat(match(true, 48, now).active()).isTrue();
    }

    @Test
    void reschedulingMovesTheWindowWithTheMatch() {
        Instant later = START.plus(Duration.ofDays(2));
        Instant now = START.plus(Duration.ofHours(30));

        assertThat(TeamManagerWindow.evaluate(TeamManagerKind.MATCH, START, true, 24, null, now).active()).isFalse();
        assertThat(TeamManagerWindow.evaluate(TeamManagerKind.MATCH, later, true, 24, null, now).active()).isTrue();
    }

    @Test
    void aCancelledMatchEndsAMatchAssignmentAtOnceWithNoEndInstant() {
        TeamManagerWindow.Result result = match(false, 24, START.minus(Duration.ofDays(1)));

        assertThat(result.active()).isFalse();
        assertThat(result.activeUntil()).isNull();
    }

    @Test
    void aMissingStartIsClosedByTheDefensiveGuard() {
        // match.match_date is NOT NULL, so this cannot happen from the database; the guard fails closed rather than throwing.
        assertThat(TeamManagerWindow.evaluate(TeamManagerKind.MATCH, null, true, 24, null, START).active()).isFalse();
    }

    @ParameterizedTest
    @CsvSource({"SEASON", "LEAGUE"})
    void aStandingAssignmentEndsAtTheStartOfTheDayAfterTheEndDate(TeamManagerKind kind) {
        LocalDate end = LocalDate.of(2031, 9, 30);
        Instant dayAfter = ServerClock.startOfDay(end.plusDays(1));

        TeamManagerWindow.Result lastMoment = TeamManagerWindow.evaluate(kind, null, true, 0, end, dayAfter.minusSeconds(1));
        TeamManagerWindow.Result atMidnight = TeamManagerWindow.evaluate(kind, null, true, 0, end, dayAfter);

        assertThat(lastMoment.active()).isTrue();
        assertThat(lastMoment.activeUntil()).isEqualTo(dayAfter);
        assertThat(atMidnight.active()).isFalse();
    }

    @ParameterizedTest
    @CsvSource({"SEASON", "LEAGUE"})
    void aStandingAssignmentWithNoEndDateStaysOpenUntilRemoved(TeamManagerKind kind) {
        TeamManagerWindow.Result result = TeamManagerWindow.evaluate(kind, null, true, 0, null, Instant.parse("2099-01-01T00:00:00Z"));

        assertThat(result.active()).isTrue();
        assertThat(result.activeUntil()).isNull();
    }

    @ParameterizedTest
    @CsvSource({"SEASON", "LEAGUE"})
    void aCancelledMatchFlagNeverEndsAStandingAssignment(TeamManagerKind kind) {
        // matchActive only means something for kind MATCH; a season or league assignment ignores it.
        TeamManagerWindow.Result result = TeamManagerWindow.evaluate(kind, null, false, 0, null, START);

        assertThat(result.active()).isTrue();
    }
}
