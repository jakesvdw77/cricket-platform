package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.dto.ScorerStripDto;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** docs/specs/165 rule 19: the Match Scorer strip of the Matches and Team Selection cards. Against mocked repositories. */
class ScorerStripsTest {

    private final ScorerAssignmentRepository assignmentRepository = mock(ScorerAssignmentRepository.class);
    private final ScorerAccess access = mock(ScorerAccess.class);
    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final ScorerStrips strips = new ScorerStrips(assignmentRepository, access, personRepository);

    private final UUID clubId = UUID.randomUUID();
    private final UUID matchId = UUID.randomUUID();
    private final UUID otherMatchId = UUID.randomUUID();
    private final Instant until = Instant.parse("2031-06-02T12:00:00Z");

    private final List<ScorerAssignment> assignments = new ArrayList<>();
    private final List<ScorerAccess.Held> evaluated = new ArrayList<>();
    private final List<Person> people = new ArrayList<>();

    @BeforeEach
    void setUp() {
        lenient().when(assignmentRepository.findByMatchIdIn(any())).thenAnswer(i -> List.copyOf(assignments));
        lenient().when(access.evaluate(any())).thenAnswer(i -> List.copyOf(evaluated));
        lenient().when(personRepository.findAllById(any())).thenAnswer(i -> List.copyOf(people));
    }

    private ScorerAssignment assign(String first, String last, UUID match, boolean active) {
        Person p = Person.builder().id(UUID.randomUUID()).firstName(first).lastName(last).build();
        people.add(p);
        ScorerAssignment a = ScorerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).matchId(match).personId(p.getId()).build();
        assignments.add(a);
        evaluated.add(new ScorerAccess.Held(a, active, active ? until : until.minusSeconds(86400L * 30)));
        return a;
    }

    @Test
    void noMatchesMeansNoQueriesAndNoStrips() {
        ScorerStrips.Result result = strips.load(List.of());

        assertThat(result.forMatch(matchId)).isEmpty();
        verify(assignmentRepository, never()).findByMatchIdIn(any());
        assertThat(ScorerStrips.Result.none().forMatch(matchId)).isEmpty();
    }

    @Test
    void aMatchWithNoScorerHasAnEmptyStripAndANullMatchIdIsEmptyNotAnError() {
        assign("Sam", "Scorer", matchId, true);

        ScorerStrips.Result result = strips.load(List.of(matchId, otherMatchId));

        assertThat(result.forMatch(otherMatchId)).isEmpty();
        assertThat(result.forMatch(null)).isEmpty();
    }

    @Test
    void anEndedAssignmentStillShowsWithItsEndOfAccess() {
        assign("Sam", "Scorer", matchId, false);

        List<ScorerStripDto> strip = strips.load(List.of(matchId)).forMatch(matchId);

        assertThat(strip).singleElement().satisfies(s -> {
            assertThat(s.name()).isEqualTo("Sam Scorer");
            assertThat(s.activeUntil()).isBefore(until);
        });
    }

    @Test
    void severalScorersOfOneMatchAreSortedByNameIgnoringCaseAndGroupedPerMatch() {
        assign("zoe", "Zed", matchId, true);
        assign("Ann", "Active", matchId, false);
        assign("bea", "Bee", matchId, true);
        assign("Cal", "Other", otherMatchId, true);

        ScorerStrips.Result result = strips.load(List.of(matchId, otherMatchId));

        assertThat(result.forMatch(matchId)).extracting(ScorerStripDto::name).containsExactly("Ann Active", "bea Bee", "zoe Zed");
        assertThat(result.forMatch(otherMatchId)).extracting(ScorerStripDto::name).containsExactly("Cal Other");
    }

    @Test
    void anAssignmentWhosePersonIsGoneIsSkippedNotAnError() {
        assign("Sam", "Scorer", matchId, true);
        people.clear();

        assertThat(strips.load(List.of(matchId)).forMatch(matchId)).isEmpty();
    }

    @Test
    void aStripCarriesOnlyANameAndTheEndOfAccessNeverAnEmailOrId() {
        assertThat(ScorerStripDto.class.getRecordComponents()).extracting(c -> c.getName()).containsExactly("name", "activeUntil");
    }
}
