package com.cricketlegend.mapper;

import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.dto.ScorerAssignmentDto;
import java.time.Instant;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/**
 * docs/specs/165: the stored fields come from the assignment, the values that need other rows or the clock (the person's name,
 * the invited flag, the window) are passed in by the service, which batches their loads.
 */
@Mapper(componentModel = "spring")
public interface ScorerAssignmentMapper {

    @Mapping(target = "id", source = "assignment.id")
    @Mapping(target = "matchId", source = "assignment.matchId")
    @Mapping(target = "name", source = "name")
    @Mapping(target = "invited", source = "invited")
    @Mapping(target = "active", source = "active")
    @Mapping(target = "activeUntil", source = "activeUntil")
    @Mapping(target = "self", source = "self")
    ScorerAssignmentDto toDto(
            ScorerAssignment assignment, String name, boolean invited, boolean active, Instant activeUntil, boolean self);
}
