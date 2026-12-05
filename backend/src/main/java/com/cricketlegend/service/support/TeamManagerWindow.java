package com.cricketlegend.service.support;

import com.cricketlegend.domain.TeamManagerKind;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;

/**
 * docs/specs/164-team-manager.md rule 3, pure (no Spring, no clock of its own): is an assignment active now, and until
 * when. Zone-free (plan flag 1): a standing assignment ends at the start of the day after its saved end date on the
 * server clock; an on-the-day assignment ends at the match start plus the club's hours; a cancelled match ends access at
 * once. A standing assignment with no saved end date stays active (until removed).
 */
public final class TeamManagerWindow {

    /** Whether the assignment is active, and the instant it ends (null when open-ended or already ended by cancellation). */
    public record Result(boolean active, Instant activeUntil) {}

    private TeamManagerWindow() {}

    /**
     * @param kind         the assignment kind
     * @param matchStart   the match start (kind MATCH)
     * @param matchActive  false when the match is cancelled (kind MATCH)
     * @param accessHours  the club's access window after the match start
     * @param endDate      the season's or league season's saved end date (kinds SEASON and LEAGUE), may be null
     * @param now          the current instant
     */
    public static Result evaluate(
            TeamManagerKind kind,
            Instant matchStart,
            boolean matchActive,
            int accessHours,
            LocalDate endDate,
            Instant now) {
        if (kind == TeamManagerKind.MATCH) {
            if (!matchActive || matchStart == null) {
                return new Result(false, null);
            }
            Instant until = matchStart.plus(Duration.ofHours(accessHours));
            return new Result(now.isBefore(until), until);
        }
        if (endDate == null) {
            return new Result(true, null);
        }
        Instant until = ServerClock.startOfDay(endDate.plusDays(1));
        return new Result(now.isBefore(until), until);
    }
}
