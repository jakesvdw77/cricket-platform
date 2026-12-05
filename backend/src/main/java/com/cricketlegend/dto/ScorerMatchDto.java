package com.cricketlegend.dto;

import com.cricketlegend.domain.MatchPhase;
import com.cricketlegend.domain.MyMatchStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/**
 * docs/specs/165: one match for the Match Scorer view. Response only. {@code sides} holds both sides (the club's own side first,
 * then home before away), each with its announced line-up in batting order and none when not announced. The field fields are the
 * same additive values {@link TeamManagerMatchDto} carries, for weather and directions. Deliberately carries no contact, batting
 * plan, bowling plan or notes of any kind, and no person id.
 */
public record ScorerMatchDto(
        UUID matchId,
        LocalDate date,
        LocalTime time,
        MatchPhase phase,
        MyMatchStatus status,
        String venue,
        String playingAreaName,
        BigDecimal playingAreaLatitude,
        BigDecimal playingAreaLongitude,
        BigDecimal playingAreaAccessLatitude,
        BigDecimal playingAreaAccessLongitude,
        String playingAreaAccessNote,
        MyMatchRefDto league,
        MyMatchRefDto season,
        List<ScorerSideDto> sides,
        TeamManagerPlayingConditionsDto playingConditions,
        String scoringUrl,
        String streamingUrl,
        Instant accessEndsAt) {}
