package com.cricketlegend.mapper;

import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.dto.TeamManagerAssignmentDto;
import java.time.Instant;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/**
 * docs/specs/164: the stored fields come from the assignment, the values that need other rows or the clock (the person's name,
 * the scope label, the invited flag, the window) are passed in by the service, which batches their loads.
 */
@Mapper(componentModel = "spring")
public interface TeamManagerAssignmentMapper {

    @Mapping(target = "id", source = "assignment.id")
    @Mapping(target = "teamId", source = "assignment.teamId")
    @Mapping(target = "kind", source = "assignment.kind")
    @Mapping(target = "seasonId", source = "assignment.seasonId")
    @Mapping(target = "leagueSeasonId", source = "assignment.leagueSeasonId")
    @Mapping(target = "matchId", source = "assignment.matchId")
    @Mapping(target = "name", source = "name")
    @Mapping(target = "scopeLabel", source = "scopeLabel")
    @Mapping(target = "invited", source = "invited")
    @Mapping(target = "active", source = "active")
    @Mapping(target = "activeUntil", source = "activeUntil")
    @Mapping(target = "self", source = "self")
    TeamManagerAssignmentDto toDto(
            TeamManagerAssignment assignment,
            String name,
            String scopeLabel,
            boolean invited,
            boolean active,
            Instant activeUntil,
            boolean self);
}
