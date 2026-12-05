package com.cricketlegend.dto;

import com.cricketlegend.domain.MatchPhase;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/** docs/specs/165: one row of the scorer's My Matches. No players. {@code accessEndsAt} is when the assignment's window closes. */
public record ScorerMatchSummaryDto(
        UUID matchId,
        LocalDate date,
        LocalTime time,
        MatchPhase phase,
        MyMatchTeamDto home,
        MyMatchTeamDto away,
        String leagueName,
        String venue,
        Instant accessEndsAt) {}
