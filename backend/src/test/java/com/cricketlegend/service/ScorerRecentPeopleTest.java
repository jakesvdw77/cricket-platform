package com.cricketlegend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.dto.TeamManagerPersonDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.mapper.TeamManagerAssignmentMapper;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.SectionRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.impl.TeamManagerAssignmentServiceImpl;
import com.cricketlegend.service.support.InvitationLimiter;
import com.cricketlegend.service.support.TeamManagerAccess;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/**
 * docs/specs/165 rule 10, picker reach: {@code recentPeople} with a {@code matchId} is gated by SELECTION_MANAGE or MATCHES_EDIT
 * (not TEAMS_EDIT) through the section of either side, and "Assigned Before" also draws on Match Scorer assignments within the
 * caller's reach. Against mocked collaborators; the same reach against real grants is in ScorerAssignmentControllerIntegrationTest.
 */
class ScorerRecentPeopleTest {

    private final AccessService accessService = mock(AccessService.class);
    private final TeamManagerAssignmentRepository assignmentRepository = mock(TeamManagerAssignmentRepository.class);
    private final ScorerAssignmentRepository scorerRepository = mock(ScorerAssignmentRepository.class);
    private final TeamRepository teamRepository = mock(TeamRepository.class);
    private final MatchRepository matchRepository = mock(MatchRepository.class);
    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final RoleAssignmentRepository roleAssignmentRepository = mock(RoleAssignmentRepository.class);
    private final SectionRepository sectionRepository = mock(SectionRepository.class);

    private final UUID clubId = UUID.randomUUID();
    private final UUID homeSection = UUID.randomUUID();
    private final UUID awaySection = UUID.randomUUID();
    private final UUID thirdSection = UUID.randomUUID();
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);

    private final List<Match> matches = new java.util.ArrayList<>();
    private Team home;
    private Team away;
    private Team third;
    private Match derby;
    private TeamManagerAssignmentServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new TeamManagerAssignmentServiceImpl(
                accessService, assignmentRepository, Mappers.getMapper(TeamManagerAssignmentMapper.class), teamRepository,
                matchRepository, mock(SeasonRepository.class), mock(LeagueSeasonRepository.class), mock(LeagueRepository.class),
                mock(LeagueAffiliationRepository.class), personRepository, mock(PersonService.class),
                mock(KeycloakProvisioningService.class), mock(TeamManagerEmailService.class), mock(InvitationLimiter.class),
                mock(TeamManagerAccess.class), roleAssignmentRepository, sectionRepository, scorerRepository);
        home = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(homeSection).name("1st XI").build();
        away = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(awaySection).name("U13").build();
        third = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(thirdSection).name("U15").build();
        derby = match(home, away);
        lenient().when(matchRepository.findAllById(any())).thenAnswer(i -> {
            Set<UUID> wanted = new HashSet<>();
            i.<Iterable<UUID>>getArgument(0).forEach(wanted::add);
            return matches.stream().filter(x -> wanted.contains(x.getId())).toList();
        });

        lenient().when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        lenient().when(roleAssignmentRepository.findByScopeTypeAndScopeId(any(), any())).thenReturn(List.of());
        lenient().when(roleAssignmentRepository.findByScopeTypeAndScopeIdIn(any(), anyCollection())).thenReturn(List.of());
        lenient().when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of());
        lenient().when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of());
        lenient().when(teamRepository.findAllById(any())).thenAnswer(i -> {
            Set<UUID> wanted = new HashSet<>();
            i.<Iterable<UUID>>getArgument(0).forEach(wanted::add);
            return List.of(home, away, third).stream().filter(t -> wanted.contains(t.getId())).toList();
        });
        // the real own-club rule, over the three teams
        lenient().when(accessService.resolveMatchSectionIds(eq(clubId), any(), any())).thenAnswer(i -> sections(i.getArgument(1), i.getArgument(2)));
        lenient().when(accessService.resolveMatchSectionIds(eq(clubId), any(), any(), any())).thenAnswer(i -> sections(i.getArgument(1), i.getArgument(2)));
    }

    private Set<UUID> sections(UUID homeId, UUID awayId) {
        Set<UUID> out = new HashSet<>();
        for (Team t : List.of(home, away, third)) {
            if (t.getId().equals(homeId) || t.getId().equals(awayId)) {
                out.add(t.getSectionId());
            }
        }
        return out;
    }

    private Match match(Team h, Team a) {
        Match m = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(h.getId()).awayTeamId(a == null ? null : a.getId())
                .awayTeamName("Occasionals").seasonId(UUID.randomUUID()).matchDate(Instant.now()).active(true).build();
        lenient().when(matchRepository.findById(m.getId())).thenReturn(Optional.of(m));
        matches.add(m);
        return m;
    }

    private Person person(String first, PersonStatus status) {
        return Person.builder().id(UUID.randomUUID()).firstName(first).lastName("Used").email(first.toLowerCase() + "@x.test").status(status).build();
    }

    private void people(Person... all) {
        when(personRepository.findAllById(any())).thenAnswer(i -> {
            Set<UUID> wanted = new HashSet<>();
            i.<Iterable<UUID>>getArgument(0).forEach(wanted::add);
            return List.of(all).stream().filter(p -> wanted.contains(p.getId())).toList();
        });
    }

    private ScorerAssignment scored(Person p, Match m) {
        return ScorerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).matchId(m.getId()).personId(p.getId()).build();
    }

    private Match other; // a second match, set per test

    private void sectionScoped(UUID... sectionIds) {
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(accessService.sectionIdsFor(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(Optional.of(Set.of(sectionIds)));
        when(accessService.sectionIdsFor(caller, clubId, Permission.MATCHES_EDIT)).thenReturn(Optional.of(Set.of()));
    }

    // ---- gate

    @Test
    void withAMatchIdTheGateIsSelectionManageOrMatchesEditNotTeamsEdit() {
        when(accessService.can(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(true); // enough without a matchId, not with one

        assertThatThrownBy(() -> service.recentPeople(caller, clubId, derby.getId())).isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("scorers");

        when(accessService.can(caller, clubId, Permission.MATCHES_EDIT)).thenReturn(true);
        assertThat(service.recentPeople(caller, clubId, derby.getId())).isEmpty();
    }

    @Test
    void theMatchMustBeInThisClubAndAnotherClubsMatchIs404() {
        Match foreign = Match.builder().id(UUID.randomUUID()).clubId(UUID.randomUUID()).homeTeamId(home.getId())
                .seasonId(UUID.randomUUID()).matchDate(Instant.now()).active(true).build();
        when(matchRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.recentPeople(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.recentPeople(caller, clubId, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aCallerWithNoReachInEitherSideOfTheMatchIs403() {
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), any(Permission.class), any());

        assertThatThrownBy(() -> service.recentPeople(caller, clubId, derby.getId())).isInstanceOf(AccessDeniedException.class);
    }

    // ---- club-wide

    @Test
    void aClubWideCallerSeesEveryoneAssignedAsAScorerInTheClubAsUsedBeforeNewestFirstAndOnce() {
        other = match(third, null);
        Person ann = person("Ann", PersonStatus.ACTIVE);
        Person bob = person("Bob", PersonStatus.ACTIVE);
        Person sue = person("Sue", PersonStatus.SUSPENDED);
        people(ann, bob, sue);
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(accessService.sectionIdsFor(any(), eq(clubId), any())).thenReturn(Optional.empty());
        when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(
                scored(ann, derby), scored(sue, derby), scored(bob, other), scored(ann, other)));

        List<TeamManagerPersonDto> result = service.recentPeople(caller, clubId, derby.getId());

        assertThat(result).extracting(TeamManagerPersonDto::firstName).containsExactly("Ann", "Bob");
        assertThat(result).extracting(TeamManagerPersonDto::source).containsOnly("USED_BEFORE");
        verify(roleAssignmentRepository).findByScopeTypeAndScopeId(any(), eq(clubId));
    }

    // ---- section scoped: home, away, neither

    @Test
    void aSectionScopedCallerWhoseSectionIsTheHomeSideReachesAScorerOfAMatchOfThatSection() {
        sectionScoped(homeSection);
        Person ann = person("Ann", PersonStatus.ACTIVE);
        people(ann);
        when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(scored(ann, derby)));

        assertThat(service.recentPeople(caller, clubId, derby.getId())).extracting(TeamManagerPersonDto::firstName).containsExactly("Ann");
        verify(accessService).assertCanAnySection(caller, clubId, Permission.SELECTION_MANAGE, Set.of(homeSection, awaySection));
        verify(roleAssignmentRepository, never()).findByScopeTypeAndScopeId(any(), any()); // no club-wide grant holders
    }

    @Test
    void aSectionScopedCallerWhoseSectionIsTheAwaySideReachesTheSameScorer() {
        sectionScoped(awaySection);
        Person ann = person("Ann", PersonStatus.ACTIVE);
        people(ann);
        when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(scored(ann, derby)));

        assertThat(service.recentPeople(caller, clubId, derby.getId())).extracting(TeamManagerPersonDto::firstName).containsExactly("Ann");
    }

    @Test
    void aSectionScopedCallerWhoseSectionIsNeitherSideIsRefusedForThatMatch() {
        sectionScoped(thirdSection);
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), any(Permission.class), eq(Set.of(homeSection, awaySection)));

        assertThatThrownBy(() -> service.recentPeople(caller, clubId, derby.getId())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aSectionScopedCallerNeverSeesAScorerAssignedOnlyOnMatchesOutsideTheirReach() {
        sectionScoped(homeSection);
        other = match(third, null); // only the third section plays in this match
        Person inReach = person("Ann", PersonStatus.ACTIVE);
        Person outside = person("Otto", PersonStatus.ACTIVE);
        people(inReach, outside);
        when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(scored(outside, other), scored(inReach, derby)));

        assertThat(service.recentPeople(caller, clubId, derby.getId())).extracting(TeamManagerPersonDto::firstName).containsExactly("Ann");
    }

    @Test
    void theClubManagerListStillAppliesAndAScorerWhoIsAlsoAManagerAppearsOnceAsAManager() {
        Section section = Section.builder().id(homeSection).clubId(clubId).build();
        Person both = person("Bea", PersonStatus.ACTIVE);
        people(both);
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(accessService.sectionIdsFor(any(), eq(clubId), any())).thenReturn(Optional.empty());
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of(section));
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(any(), eq(clubId))).thenReturn(List.of(
                com.cricketlegend.domain.RoleAssignment.builder().id(UUID.randomUUID()).personId(both.getId())
                        .role(com.cricketlegend.domain.RoleAssignmentRole.CLUB_ADMIN)
                        .scopeType(com.cricketlegend.domain.ScopeType.CLUB).scopeId(clubId).build()));
        when(scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(scored(both, derby)));

        assertThat(service.recentPeople(caller, clubId, derby.getId())).singleElement()
                .satisfies(p -> assertThat(p.source()).isEqualTo("CLUB_MANAGER"));
    }
}
