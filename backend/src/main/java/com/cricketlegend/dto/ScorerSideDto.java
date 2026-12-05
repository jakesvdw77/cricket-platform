package com.cricketlegend.dto;

import java.util.List;

/**
 * docs/specs/165 rules 5 and 14: one side of the match. {@code lineup} is empty unless the side is {@code announced}, so an
 * unannounced side carries no names, numbers or markers. {@code lineupOnRecord} is false for a team the club holds no line-up for
 * (an opposition club's team): the screen then shows only the name and "No line-up held for this team", not "not announced yet".
 */
public record ScorerSideDto(
        String teamName, String logoUrl, boolean home, boolean announced, boolean lineupOnRecord, List<ScorerPlayerDto> lineup) {}
