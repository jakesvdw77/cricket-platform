package com.cricketlegend.dto;

import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.TeamManagerKind;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/**
 * docs/specs/164: one row of the team manager's My Matches. {@code accessEndsAt} is null when the assignment is open-ended
 * (a season or league assignment with no saved end date). {@code teamId} is the club team the caller looks after in this match.
 */
public record TeamManagerMatchSummaryDto(
        UUID matchId,
        UUID teamId,
        LocalDate date,
        LocalTime time,
        MatchPhase phase,
        MyMatchTeamDto home,
        MyMatchTeamDto away,
        String leagueName,
        String venue,
        TeamManagerKind kind,
        Instant accessEndsAt,
        boolean announced) {}
