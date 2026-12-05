package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.TeamManagerStripDto;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/specs/164 rule 3 and the strips of the Matches and Team Selection cards. Ended assignments are listed too (decided
 * 2026-12-05: a past match keeps its manager), a derby is split per side, and a MATCH assignment covers only its own match.
 */
class TeamManagerStripsTest {

    private final TeamManagerAssignmentRepository assignmentRepository = mock(TeamManagerAssignmentRepository.class);
    private final TeamManagerAccess access = mock(TeamManagerAccess.class);
    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final LeagueSeasonRepository leagueSeasonRepository = mock(LeagueSeasonRepository.class);
    private final TeamManagerStrips strips = new TeamManagerStrips(assignmentRepository, access, personRepository, leagueSeasonRepository);

    private final UUID clubId = UUID.randomUUID();
    private final UUID teamA = UUID.randomUUID();
    private final UUID teamB = UUID.randomUUID();
    private final UUID seasonId = UUID.randomUUID();
    private final UUID leagueId = UUID.randomUUID();
    private final UUID matchId = UUID.randomUUID();
    private final UUID otherMatchId = UUID.randomUUID();
    private final Instant until = Instant.parse("2031-06-02T12:00:00Z");

    private final List<TeamManagerAssignment> assignments = new ArrayList<>();
    private final List<TeamManagerAccess.Held> evaluated = new ArrayList<>();
    private final List<Person> people = new ArrayList<>();

    @BeforeEach
    void setUp() {
        lenient().when(assignmentRepository.findByMatchIdIn(any())).thenAnswer(i -> assignments.stream()
                .filter(a -> a.getKind() == TeamManagerKind.MATCH).toList());
        lenient().when(assignmentRepository.findByTeamIdInAndKindNot(any(), any())).thenAnswer(i -> assignments.stream()
                .filter(a -> a.getKind() != TeamManagerKind.MATCH).toList());
        lenient().when(access.evaluate(any())).thenAnswer(i -> List.copyOf(evaluated));
        lenient().when(leagueSeasonRepository.findAllById(any())).thenReturn(List.of());
        lenient().when(personRepository.findAllById(any())).thenAnswer(i -> List.copyOf(people));
    }

    private Person person(String first, String last) {
        Person p = Person.builder().id(UUID.randomUUID()).firstName(first).lastName(last).build();
        people.add(p);
        return p;
    }

    private TeamManagerAssignment assign(Person p, UUID team, TeamManagerKind kind, UUID matchOrNull, boolean active) {
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(p.getId())
                .teamId(team).kind(kind).matchId(matchOrNull).seasonId(kind == TeamManagerKind.SEASON ? seasonId : null).build();
        assignments.add(a);
        evaluated.add(new TeamManagerAccess.Held(a, active, active ? until : until.minusSeconds(86400L * 30)));
        return a;
    }

    private TeamManagerStrips.MatchRef match(UUID id, UUID home, UUID away) {
        return new TeamManagerStrips.MatchRef(id, home, away, seasonId, leagueId);
    }

    @Test
    void noMatchesMeansNoQueriesAndNoStrips() {
        TeamManagerStrips.Result result = strips.load(List.of());

        assertThat(result.forMatch(matchId)).isEmpty();
        verify(assignmentRepository, never()).findByMatchIdIn(any());
    }

    @Test
    void anEndedAssignmentStillShowsOnTheStrip() {
        Person sam = person("Sam", "Stand");
        assign(sam, teamA, TeamManagerKind.MATCH, matchId, false);

        List<TeamManagerStripDto> side = strips.load(List.of(match(matchId, teamA, null))).forSide(matchId, teamA);

        assertThat(side).hasSize(1);
        assertThat(side.get(0).name()).isEqualTo("Sam Stand");
        assertThat(side.get(0).kind()).isEqualTo(TeamManagerKind.MATCH);
        assertThat(side.get(0).activeUntil()).isBefore(until); // the end of access is carried so the card can say it ended
    }

    @Test
    void activeAndEndedAssignmentsAppearTogetherStandingFirst() {
        Person live = person("Ann", "Active");
        Person gone = person("Eve", "Ended");
        assign(live, teamA, TeamManagerKind.MATCH, matchId, true);
        assign(gone, teamA, TeamManagerKind.SEASON, null, false);

        List<TeamManagerStripDto> side = strips.load(List.of(match(matchId, teamA, null))).forSide(matchId, teamA);

        assertThat(side).extracting(TeamManagerStripDto::name).containsExactly("Eve Ended", "Ann Active");
    }

    @Test
    void aDerbyIsSplitPerTeamSoEachSideShowsOnlyItsOwnManager() {
        Person home = person("Hana", "Home");
        Person away = person("Abel", "Away");
        assign(home, teamA, TeamManagerKind.MATCH, matchId, true);
        assign(away, teamB, TeamManagerKind.MATCH, matchId, true);

        TeamManagerStrips.Result result = strips.load(List.of(match(matchId, teamA, teamB)));

        assertThat(result.forSide(matchId, teamA)).extracting(TeamManagerStripDto::name).containsExactly("Hana Home");
        assertThat(result.forSide(matchId, teamB)).extracting(TeamManagerStripDto::name).containsExactly("Abel Away");
        assertThat(result.forMatch(matchId)).extracting(TeamManagerStripDto::name).containsExactlyInAnyOrder("Hana Home", "Abel Away");
        assertThat(result.forSide(matchId, UUID.randomUUID())).isEmpty();
        assertThat(result.forSide(null, teamA)).isEmpty();
    }

    @Test
    void aMatchAssignmentCoversOnlyItsOwnMatchWhileAStandingOneCoversEveryMatchOfTheTeam() {
        Person day = person("Dee", "Day");
        Person season = person("Sol", "Season");
        assign(day, teamA, TeamManagerKind.MATCH, matchId, true);
        assign(season, teamA, TeamManagerKind.SEASON, null, true);

        TeamManagerStrips.Result result = strips.load(List.of(match(matchId, teamA, null), match(otherMatchId, teamA, null)));

        assertThat(result.forSide(matchId, teamA)).extracting(TeamManagerStripDto::name).containsExactly("Sol Season", "Dee Day");
        assertThat(result.forSide(otherMatchId, teamA)).extracting(TeamManagerStripDto::name).containsExactly("Sol Season");
    }

    @Test
    void aStandingAssignmentOfAnotherSeasonDoesNotShow() {
        Person old = person("Olga", "Old");
        TeamManagerAssignment a = assign(old, teamA, TeamManagerKind.SEASON, null, true);
        a.setSeasonId(UUID.randomUUID());

        assertThat(strips.load(List.of(match(matchId, teamA, null))).forMatch(matchId)).isEmpty();
    }

    @Test
    void aLeagueAssignmentShowsOnlyOnMatchesOfThatLeagueAndSeason() {
        Person lee = person("Lee", "League");
        UUID leagueSeasonId = UUID.randomUUID();
        TeamManagerAssignment a = assign(lee, teamA, TeamManagerKind.LEAGUE, null, true);
        a.setLeagueSeasonId(leagueSeasonId);
        a.setSeasonId(null);
        LeagueSeason ls = LeagueSeason.builder().id(leagueSeasonId).leagueId(leagueId).seasonId(seasonId).build();
        lenient().when(leagueSeasonRepository.findAllById(any())).thenReturn(List.of(ls));
        TeamManagerStrips.MatchRef friendly = new TeamManagerStrips.MatchRef(otherMatchId, teamA, null, seasonId, null);

        TeamManagerStrips.Result result = strips.load(List.of(match(matchId, teamA, null), friendly));

        assertThat(result.forSide(matchId, teamA)).extracting(TeamManagerStripDto::name).containsExactly("Lee League");
        assertThat(result.forSide(otherMatchId, teamA)).isEmpty();
    }

    @Test
    void aStripCarriesOnlyTheTeamNameKindAndEndNothingElse() {
        assertThat(TeamManagerStripDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("teamId", "name", "kind", "activeUntil");
    }
}
