package com.cricketlegend.service.support;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.dto.ScorerStripDto;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * docs/specs/165 rule 19: the Match Scorer strip of the Matches and Team Selection cards, for a whole page of matches in a
 * fixed number of statements (one for the assignments, plus the batched window evaluation and the people), never one query per
 * card. Ended assignments appear too, so a past match still shows who scored it; whether the person can still open anything is
 * {@link ScorerAccess}'s decision, never this display's. A strip carries a name and the end of access, nothing else.
 */
@Component
public class ScorerStrips {

    /** The strips of a page of matches, by match. */
    public static final class Result {
        private final Map<UUID, List<ScorerStripDto>> byMatch;

        Result(Map<UUID, List<ScorerStripDto>> byMatch) {
            this.byMatch = byMatch;
        }

        /** No scorers anywhere. */
        public static Result none() {
            return new Result(Map.of());
        }

        /** The scorers of one match (empty when none), by name. */
        public List<ScorerStripDto> forMatch(UUID matchId) {
            return matchId == null ? List.of() : byMatch.getOrDefault(matchId, List.of());
        }
    }

    private final ScorerAssignmentRepository assignmentRepository;
    private final ScorerAccess scorerAccess;
    private final PersonRepository personRepository;

    public ScorerStrips(
            ScorerAssignmentRepository assignmentRepository, ScorerAccess scorerAccess, PersonRepository personRepository) {
        this.assignmentRepository = assignmentRepository;
        this.scorerAccess = scorerAccess;
        this.personRepository = personRepository;
    }

    public Result load(Collection<UUID> matchIds) {
        if (matchIds.isEmpty()) {
            return new Result(Map.of());
        }
        List<ScorerAssignment> assignments = assignmentRepository.findByMatchIdIn(matchIds);
        if (assignments.isEmpty()) {
            return new Result(Map.of());
        }
        List<ScorerAccess.Held> held = scorerAccess.evaluate(assignments);
        Map<UUID, Person> people = personRepository
                .findAllById(assignments.stream().map(ScorerAssignment::getPersonId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Person::getId, p -> p));
        Map<UUID, List<ScorerStripDto>> out = new HashMap<>();
        for (ScorerAccess.Held h : held) {
            Person person = people.get(h.assignment().getPersonId());
            if (person == null) {
                continue;
            }
            out.computeIfAbsent(h.assignment().getMatchId(), k -> new ArrayList<>())
                    .add(new ScorerStripDto(LinkRequestMapper.fullName(person), h.activeUntil()));
        }
        out.values().forEach(list -> list.sort(Comparator.comparing(ScorerStripDto::name, String.CASE_INSENSITIVE_ORDER)));
        return new Result(out);
    }
}
