package com.cricketlegend.dto;

import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.MyMatchStatus;
import com.cricketlegend.domain.TeamManagerKind;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/**
 * docs/specs/164: one match for the team manager view. Response only. {@code lineup} is always in batting order (rule 7),
 * the twelfth man last, whatever the side's show-batting-order setting says, and is empty when no side is saved yet. The
 * field fields are the same additive values {@link MyMatchDto} carries. Deliberately carries no email, date of birth,
 * address or medical detail of any player, and no other team's players.
 */
public record TeamManagerMatchDto(
        UUID matchId,
        UUID teamId,
        LocalDate date,
        LocalTime time,
        MatchPhase phase,
        MyMatchStatus status,
        String venue,
        UUID playingAreaId,
        String playingAreaName,
        BigDecimal playingAreaLatitude,
        BigDecimal playingAreaLongitude,
        BigDecimal playingAreaAccessLatitude,
        BigDecimal playingAreaAccessLongitude,
        String playingAreaAccessNote,
        MyMatchTeamDto ourTeam,
        MyMatchTeamDto opposition,
        boolean ourSideHome,
        MyMatchRefDto league,
        MyMatchRefDto season,
        TeamManagerKind kind,
        Instant accessEndsAt,
        boolean announced,
        boolean sideSaved,
        TeamManagerPlayerDto captain,
        TeamManagerPlayerDto keeper,
        List<TeamManagerPlayerDto> lineup,
        List<String> notes,
        TeamManagerPlayingConditionsDto playingConditions,
        List<TeamManagerBowlerDto> bowlingPlan,
        String scoringUrl,
        String streamingUrl) {}
