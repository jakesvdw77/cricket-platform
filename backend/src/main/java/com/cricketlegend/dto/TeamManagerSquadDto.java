package com.cricketlegend.dto;

import com.cricketlegend.domain.TeamManagerKind;
import java.util.List;
import java.util.UUID;

/**
 * docs/specs/164 rule 6: the squad page of a standing team manager: the team's season squad with contacts, the notes of the
 * assignment that grants access, and the playing conditions of each league the team plays in that season.
 */
public record TeamManagerSquadDto(
        UUID teamId,
        MyMatchTeamDto team,
        MyMatchRefDto season,
        TeamManagerKind kind,
        List<TeamManagerPlayerDto> players,
        List<String> notes,
        List<TeamManagerPlayingConditionsDto> playingConditions) {}
