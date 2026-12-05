package com.cricketlegend.dto;

import com.cricketlegend.domain.TeamManagerKind;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * docs/specs/164: assign a person to one of the club's teams. Exactly one of {@code seasonId} (kind SEASON),
 * {@code leagueSeasonId} (kind LEAGUE) and {@code matchId} (kind MATCH) is given. {@code notes} are bullet points
 * (at most 10 of 200 characters, checked by the service).
 */
public record AddTeamManagerRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @NotNull TeamManagerKind kind,
        UUID seasonId,
        UUID leagueSeasonId,
        UUID matchId,
        List<String> notes) {}
