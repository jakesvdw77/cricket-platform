package com.cricketlegend.dto;

import java.util.UUID;

/**
 * docs/specs/164: a league a team plays in for a season, as an option for a LEAGUE team manager assignment. {@code
 * leagueSeasonId} is null when the league has no league_season row (no dates set) for that season: a league assignment needs
 * that row, so the screen keeps League unavailable for such a league. No row is ever created by reading this.
 */
public record TeamManagerLeagueOptionDto(UUID leagueId, String leagueName, UUID leagueSeasonId) {}
