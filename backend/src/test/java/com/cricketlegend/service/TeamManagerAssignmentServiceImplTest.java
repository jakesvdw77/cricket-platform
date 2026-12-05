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
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueAffiliation;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.RoleAssignmentRole;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.AddTeamManagerRequest;
import com.cricketlegend.dto.AddTeamManagerResultDto;
import com.cricketlegend.dto.TeamManagerAssignmentDto;
import com.cricketlegend.dto.TeamManagerLeagueOptionDto;
import com.cricketlegend.dto.RecentNoteDto;
import com.cricketlegend.dto.TeamManagerPersonDto;
import com.cricketlegend.dto.UpdateTeamManagerNotesRequest;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.exception.LinkRateLimitedException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.mapper.TeamManagerAssignmentMapper;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.SectionRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.impl.TeamManagerAssignmentServiceImpl;
import com.cricketlegend.service.support.InvitationLimiter;
import com.cricketlegend.service.support.TeamManagerAccess;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/** docs/specs/164 rules 9 to 14, 17 and 22: one test per rule, against mocked collaborators. */
class TeamManagerAssignmentServiceImplTest {

    private final AccessService accessService = mock(AccessService.class);
    private final TeamManagerAssignmentRepository assignmentRepository = mock(TeamManagerAssignmentRepository.class);
    private final TeamRepository teamRepository = mock(TeamRepository.class);
    private final MatchRepository matchRepository = mock(MatchRepository.class);
    private final SeasonRepository seasonRepository = mock(SeasonRepository.class);
    private final LeagueSeasonRepository leagueSeasonRepository = mock(LeagueSeasonRepository.class);
    private final LeagueRepository leagueRepository = mock(LeagueRepository.class);
    private final LeagueAffiliationRepository affiliationRepository = mock(LeagueAffiliationRepository.class);
    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final PersonService personService = mock(PersonService.class);
    private final KeycloakProvisioningService keycloak = mock(KeycloakProvisioningService.class);
    private final TeamManagerEmailService emailService = mock(TeamManagerEmailService.class);
    private final InvitationLimiter limiter = mock(InvitationLimiter.class);
    private final TeamManagerAccess teamManagerAccess = mock(TeamManagerAccess.class);
    private final RoleAssignmentRepository roleAssignmentRepository = mock(RoleAssignmentRepository.class);
    private final SectionRepository sectionRepository = mock(SectionRepository.class);

    private final UUID clubId = UUID.randomUUID();
    private final UUID otherClubId = UUID.randomUUID();
    private final UUID sectionId = UUID.randomUUID();
    private final UUID callerId = UUID.randomUUID();
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);

    private Team team;
    private Match match;
    private Season season;
    private LeagueSeason leagueSeason;
    private League league;
    private Person newPerson;
    private TeamManagerAssignmentServiceImpl service;
    private final List<TeamManagerAssignment> saved = new ArrayList<>();

    @BeforeEach
    void setUp() {
        service = new TeamManagerAssignmentServiceImpl(
                accessService, assignmentRepository, Mappers.getMapper(TeamManagerAssignmentMapper.class), teamRepository,
                matchRepository, seasonRepository, leagueSeasonRepository, leagueRepository, affiliationRepository,
                personRepository, personService, keycloak, emailService, limiter, teamManagerAccess,
                roleAssignmentRepository, sectionRepository,
                mock(com.cricketlegend.repository.ScorerAssignmentRepository.class));

        team = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(sectionId).name("1st XI").build();
        season = Season.builder().id(UUID.randomUUID()).clubId(clubId).label("2031").build();
        league = League.builder().id(UUID.randomUUID()).clubId(clubId).name("Premier League").build();
        leagueSeason = LeagueSeason.builder().id(UUID.randomUUID()).leagueId(league.getId()).seasonId(season.getId()).build();
        match = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(team.getId()).awayTeamName("Occasionals")
                .seasonId(season.getId()).matchDate(Instant.parse("2031-06-01T12:00:00Z")).active(true).build();
        newPerson = Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Stand").email("sam@example.com")
                .status(PersonStatus.PENDING).build();

        lenient().when(accessService.resolveCurrentPersonId(caller)).thenReturn(callerId);
        lenient().when(teamRepository.findById(team.getId())).thenReturn(Optional.of(team));
        lenient().when(matchRepository.findById(match.getId())).thenReturn(Optional.of(match));
        lenient().when(seasonRepository.findById(season.getId())).thenReturn(Optional.of(season));
        lenient().when(leagueSeasonRepository.findById(leagueSeason.getId())).thenReturn(Optional.of(leagueSeason));
        lenient().when(leagueRepository.findById(league.getId())).thenReturn(Optional.of(league));
        lenient().when(affiliationRepository.existsByLeagueIdAndTeamIdAndSeasonId(league.getId(), team.getId(), season.getId()))
                .thenReturn(true);
        lenient().when(personService.findOrCreatePerson(any(), any(), any(), any())).thenReturn(newPerson);
        lenient().when(assignmentRepository.findDuplicate(any(), any(), any(), any())).thenReturn(Optional.empty());
        lenient().when(assignmentRepository.save(any(TeamManagerAssignment.class))).thenAnswer(i -> {
            TeamManagerAssignment a = i.getArgument(0);
            if (a.getId() == null) {
                a.setId(UUID.randomUUID());
            }
            if (saved.stream().noneMatch(x -> x == a)) {
                saved.add(a); // add() saves a second time after the invitation, so count each assignment once
            }
            return a;
        });
        lenient().when(teamManagerAccess.evaluate(any())).thenAnswer(i -> i.<List<TeamManagerAssignment>>getArgument(0).stream()
                .map(a -> new TeamManagerAccess.Held(a, true, null)).toList());
        lenient().when(personRepository.findAllById(any())).thenReturn(List.of(newPerson));
        lenient().when(matchRepository.findAllById(any())).thenReturn(List.of(match));
        lenient().when(seasonRepository.findAllById(any())).thenReturn(List.of(season));
        lenient().when(leagueSeasonRepository.findAllById(any())).thenReturn(List.of(leagueSeason));
        lenient().when(leagueRepository.findAllById(any())).thenReturn(List.of(league));
        lenient().when(teamRepository.findAllById(any())).thenReturn(List.of(team));
    }

    private AddTeamManagerRequest matchRequest(List<String> notes) {
        return new AddTeamManagerRequest("Sam@Example.com ", " Sam ", " Stand ", TeamManagerKind.MATCH, null, null, match.getId(), notes);
    }

    private AddTeamManagerRequest seasonRequest() {
        return new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.SEASON, season.getId(), null, null, null);
    }

    private AddTeamManagerRequest leagueRequest() {
        return new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.LEAGUE, null, leagueSeason.getId(), null, null);
    }

    // ------------------------------------------------------------------ rule 9: who can assign

    @Test
    void anOnTheDayAssignmentIsCheckedAgainstSelectionManageOnTheTeamsSection() {
        service.add(caller, clubId, team.getId(), matchRequest(null));

        verify(accessService).assertCan(caller, clubId, Permission.SELECTION_MANAGE, sectionId);
        verify(accessService, never()).assertCan(any(), any(), eq(Permission.TEAMS_EDIT), any());
    }

    @Test
    void aSeasonOrLeagueAssignmentIsCheckedAgainstTeamsEditOnTheTeamsSection() {
        service.add(caller, clubId, team.getId(), seasonRequest());
        service.add(caller, clubId, team.getId(), leagueRequest());

        verify(accessService, org.mockito.Mockito.times(2)).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);
        verify(accessService, never()).assertCan(any(), any(), eq(Permission.SELECTION_MANAGE), any());
    }

    @Test
    void aSelectorWithoutTeamsEditCanAssignOnTheDayButNotForTheSeason() {
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);

        assertThat(service.add(caller, clubId, team.getId(), matchRequest(null)).assignment().kind()).isEqualTo(TeamManagerKind.MATCH);
        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), seasonRequest())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), leagueRequest())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aTeamsEditHolderWithoutSelectionManageCannotAssignOnTheDay() {
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(caller, clubId, Permission.SELECTION_MANAGE, sectionId);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(null))).isInstanceOf(AccessDeniedException.class);
        assertThat(saved).isEmpty();
        verify(personService, never()).findOrCreatePerson(any(), any(), any(), any());
    }

    @Test
    void aDeniedCallerChangesNothingAndNoPersonIsCreatedNorInvited() {
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(eq(caller), eq(clubId), any(Permission.class), any(UUID.class));

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), seasonRequest())).isInstanceOf(AccessDeniedException.class);

        assertThat(saved).isEmpty();
        verify(personService, never()).findOrCreatePerson(any(), any(), any(), any());
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void aTeamOfAnotherClubIs404BeforeAnyPermissionCheck() {
        Team foreign = Team.builder().id(UUID.randomUUID()).clubId(otherClubId).sectionId(UUID.randomUUID()).build();
        when(teamRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.add(caller, clubId, foreign.getId(), matchRequest(null))).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.add(caller, clubId, UUID.randomUUID(), matchRequest(null))).isInstanceOf(NotFoundException.class);
        verify(accessService, never()).assertCan(any(), any(), any(), any());
    }

    // ------------------------------------------------------------------ scope validation

    @Test
    void aMatchOfAnotherClubIs404() {
        Match foreign = Match.builder().id(UUID.randomUUID()).clubId(otherClubId).homeTeamId(team.getId()).seasonId(season.getId())
                .matchDate(Instant.now()).active(true).build();
        when(matchRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));
        AddTeamManagerRequest request = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.MATCH, null, null, foreign.getId(), null);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), request)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aMatchTheTeamDoesNotPlayInIsA400() {
        Match elsewhere = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(UUID.randomUUID()).awayTeamId(UUID.randomUUID())
                .seasonId(season.getId()).matchDate(Instant.now()).active(true).build();
        when(matchRepository.findById(elsewhere.getId())).thenReturn(Optional.of(elsewhere));
        AddTeamManagerRequest request = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.MATCH, null, null, elsewhere.getId(), null);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), request)).isInstanceOf(ValidationException.class);
    }

    @Test
    void theAwaySideOfAMatchCanAlsoBeAssigned() {
        Match away = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(UUID.randomUUID()).awayTeamId(team.getId())
                .seasonId(season.getId()).matchDate(Instant.now()).active(true).build();
        when(matchRepository.findById(away.getId())).thenReturn(Optional.of(away));
        AddTeamManagerRequest request = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.MATCH, null, null, away.getId(), null);

        service.add(caller, clubId, team.getId(), request);

        assertThat(saved).singleElement().satisfies(a -> assertThat(a.getMatchId()).isEqualTo(away.getId()));
    }

    @Test
    void exactlyOneScopeIdMustBeGivenForTheKind() {
        AddTeamManagerRequest matchAndSeason = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.MATCH, season.getId(), null, match.getId(), null);
        AddTeamManagerRequest seasonWithNoSeason = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.SEASON, null, null, null, null);
        AddTeamManagerRequest seasonAndMatch = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.SEASON, season.getId(), null, match.getId(), null);
        AddTeamManagerRequest leagueWithSeasonId = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.LEAGUE, season.getId(), leagueSeason.getId(), null, null);

        for (AddTeamManagerRequest bad : List.of(matchAndSeason, seasonWithNoSeason, seasonAndMatch, leagueWithSeasonId)) {
            assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), bad)).isInstanceOf(ValidationException.class);
        }
        assertThat(saved).isEmpty();
    }

    @Test
    void aSeasonOfAnotherClubIs404() {
        Season foreign = Season.builder().id(UUID.randomUUID()).clubId(otherClubId).build();
        when(seasonRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));
        AddTeamManagerRequest request = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.SEASON, foreign.getId(), null, null, null);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), request)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aLeagueSeasonOfAnotherClubsLeagueIs404() {
        League foreignLeague = League.builder().id(UUID.randomUUID()).clubId(otherClubId).name("Theirs").build();
        LeagueSeason foreign = LeagueSeason.builder().id(UUID.randomUUID()).leagueId(foreignLeague.getId()).seasonId(season.getId()).build();
        when(leagueRepository.findById(foreignLeague.getId())).thenReturn(Optional.of(foreignLeague));
        when(leagueSeasonRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));
        AddTeamManagerRequest request = new AddTeamManagerRequest("sam@example.com", "Sam", "Stand", TeamManagerKind.LEAGUE, null, foreign.getId(), null, null);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), request)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aLeagueTheTeamIsNotAffiliatedToInThatSeasonIsA400() {
        when(affiliationRepository.existsByLeagueIdAndTeamIdAndSeasonId(league.getId(), team.getId(), season.getId())).thenReturn(false);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), leagueRequest())).isInstanceOf(ValidationException.class);
    }

    // ------------------------------------------------------------------ rule 17: notes

    @Test
    void notesAreStoredOneBulletPerLineWithBlanksDropped() {
        service.add(caller, clubId, team.getId(), matchRequest(List.of("  Meet at 8  ", "", "   ", "Toss at 9\nsharp")));

        assertThat(saved.get(0).getNotes()).isEqualTo("Meet at 8\nToss at 9 sharp");
    }

    @Test
    void tenBulletsOfTwoHundredCharactersAreAcceptedAndAnEleventhOrAnOverlongOneIsA400() {
        String max = "x".repeat(200);
        service.add(caller, clubId, team.getId(), matchRequest(java.util.Collections.nCopies(10, max)));
        assertThat(saved).hasSize(1);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(java.util.Collections.nCopies(11, "a"))))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(List.of("x".repeat(201)))))
                .isInstanceOf(ValidationException.class);
        assertThat(saved).hasSize(1);
    }

    @Test
    void elevenBulletsWhereOneIsBlankAreAccepted() {
        List<String> notes = new ArrayList<>(java.util.Collections.nCopies(10, "a"));
        notes.add(" ");

        service.add(caller, clubId, team.getId(), matchRequest(notes));

        assertThat(saved).hasSize(1);
    }

    @Test
    void noNotesStoresNull() {
        service.add(caller, clubId, team.getId(), matchRequest(null));
        service.add(caller, clubId, team.getId(), matchRequest(List.of(" ")));

        assertThat(saved).allSatisfy(a -> assertThat(a.getNotes()).isNull());
    }

    // ------------------------------------------------------------------ rule 10: invitation and limiter

    @Test
    void theInvitationLimitIsCheckedBeforeAPersonIsCreatedAndA429NothingSaved() {
        doThrow(new LinkRateLimitedException(3600)).when(limiter).assertWithinLimit(clubId);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(null))).isInstanceOf(LinkRateLimitedException.class);

        assertThat(saved).isEmpty();
        verify(personService, never()).findOrCreatePerson(any(), any(), any(), any());
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void aPersonWithNoAccountGetsExactlyOneInvitationAndTheAssignmentIsMarkedInvited() {
        AddTeamManagerResultDto result = service.add(caller, clubId, team.getId(), matchRequest(null));

        verify(keycloak).provisionAccount(newPerson);
        verify(emailService, never()).sendAfterCommit(any());
        assertThat(result.accountExisted()).isFalse();
        assertThat(result.invitationSent()).isTrue();
        assertThat(result.invitationFailed()).isFalse();
        assertThat(newPerson.getKeycloakProvisionedAt()).isNotNull();
        assertThat(saved.get(0).getInvitationSentAt()).isNotNull();
        assertThat(result.assignment().invited()).isTrue(); // the person is still PENDING
    }

    @Test
    void aPersonWithAnAccountGetsTheShortEmailAndNoInvitation() {
        newPerson.setKeycloakUserId("kc-existing");
        newPerson.setStatus(PersonStatus.ACTIVE);

        AddTeamManagerResultDto result = service.add(caller, clubId, team.getId(), matchRequest(null));

        verify(keycloak, never()).provisionAccount(any());
        verify(emailService).sendAfterCommit(saved.get(0).getId());
        assertThat(result.accountExisted()).isTrue();
        assertThat(result.invitationSent()).isFalse();
        assertThat(saved.get(0).getInvitationSentAt()).isNull();
    }

    @Test
    void aPersonProvisionedBeforeButNotYetLoggedInCountsAsAnExistingAccountSoNoSecondInvitationGoesOut() {
        newPerson.setKeycloakProvisionedAt(Instant.now().minusSeconds(3600));

        AddTeamManagerResultDto result = service.add(caller, clubId, team.getId(), matchRequest(null));

        verify(keycloak, never()).provisionAccount(any());
        assertThat(result.accountExisted()).isTrue();
    }

    @Test
    void aKeycloakFailureKeepsTheAssignmentAndSaysTheInvitationFailed() {
        doThrow(new KeycloakProvisioningException("down", new RuntimeException("boom"))).when(keycloak).provisionAccount(newPerson);

        AddTeamManagerResultDto result = service.add(caller, clubId, team.getId(), matchRequest(null));

        assertThat(saved).hasSize(1);
        assertThat(result.invitationFailed()).isTrue();
        assertThat(result.invitationSent()).isFalse();
        assertThat(saved.get(0).getInvitationSentAt()).isNull();
    }

    @Test
    void theEmailIsLowerCasedAndTheNamesTrimmedBeforeThePersonIsFoundOrCreated() {
        service.add(caller, clubId, team.getId(), matchRequest(null));

        verify(personService).findOrCreatePerson("Sam", "Stand", "sam@example.com", null);
    }

    // ------------------------------------------------------------------ rules 10 and 11: suspended and duplicate

    @Test
    void aSuspendedPersonCannotBeAssignedAndNothingIsSaved() {
        newPerson.setStatus(PersonStatus.SUSPENDED);

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(null))).isInstanceOf(ConflictException.class);

        assertThat(saved).isEmpty();
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void theSamePersonOnTheSameTeamForTheSameScopeTwiceIsA409NamingTheExistingOne() {
        when(assignmentRepository.findDuplicate(newPerson.getId(), team.getId(), TeamManagerKind.MATCH, match.getId()))
                .thenReturn(Optional.of(TeamManagerAssignment.builder().id(UUID.randomUUID()).build()));

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), matchRequest(null)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("Sam Stand")
                .hasMessageContaining("1st XI")
                .hasMessageContaining("match");
        assertThat(saved).isEmpty();
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void theDuplicateMessageNamesTheSeasonAndLeagueScopes() {
        when(assignmentRepository.findDuplicate(any(), any(), eq(TeamManagerKind.SEASON), any()))
                .thenReturn(Optional.of(TeamManagerAssignment.builder().build()));
        when(assignmentRepository.findDuplicate(any(), any(), eq(TeamManagerKind.LEAGUE), any()))
                .thenReturn(Optional.of(TeamManagerAssignment.builder().build()));

        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), seasonRequest())).hasMessageContaining("season");
        assertThatThrownBy(() -> service.add(caller, clubId, team.getId(), leagueRequest())).hasMessageContaining("league");
    }

    // ------------------------------------------------------------------ the assignment saved

    @Test
    void theSavedAssignmentCarriesTheKindScopeGrantorAndNothingOfTheOtherScopes() {
        service.add(caller, clubId, team.getId(), matchRequest(null));
        service.add(caller, clubId, team.getId(), seasonRequest());
        service.add(caller, clubId, team.getId(), leagueRequest());

        TeamManagerAssignment onTheDay = saved.get(0);
        assertThat(onTheDay.getClubId()).isEqualTo(clubId);
        assertThat(onTheDay.getTeamId()).isEqualTo(team.getId());
        assertThat(onTheDay.getGrantedByPersonId()).isEqualTo(callerId);
        assertThat(onTheDay.getMatchId()).isEqualTo(match.getId());
        assertThat(onTheDay.getSeasonId()).isNull();
        assertThat(onTheDay.getLeagueSeasonId()).isNull();
        assertThat(saved.get(1).getSeasonId()).isEqualTo(season.getId());
        assertThat(saved.get(1).getMatchId()).isNull();
        assertThat(saved.get(2).getLeagueSeasonId()).isEqualTo(leagueSeason.getId());
        assertThat(saved.get(2).getSeasonId()).isNull();
    }

    // ------------------------------------------------------------------ list

    @Test
    void listNeedsSelectionViewOnTheTeamsSectionAndNeverCarriesEmailPhoneOrNotes() {
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(newPerson.getId())
                .teamId(team.getId()).kind(TeamManagerKind.MATCH).matchId(match.getId()).notes("secret").build();
        when(assignmentRepository.findByTeamId(team.getId())).thenReturn(List.of(a));

        List<TeamManagerAssignmentDto> rows = service.list(caller, clubId, team.getId());

        verify(accessService).assertCan(caller, clubId, Permission.SELECTION_VIEW, sectionId);
        assertThat(rows).singleElement().satisfies(r -> {
            assertThat(r.name()).isEqualTo("Sam Stand");
            assertThat(r.scopeLabel()).startsWith("Against Occasionals, 1 Jun 2031");
            assertThat(r.self()).isFalse();
        });
        assertThat(TeamManagerAssignmentDto.class.getRecordComponents()).extracting(c -> c.getName())
                .doesNotContain("email", "phone", "notes");
    }

    @Test
    void listOrdersActiveFirstThenStandingBeforeOnTheDayThenByName() {
        Person zed = Person.builder().id(UUID.randomUUID()).firstName("Zed").lastName("Z").status(PersonStatus.ACTIVE).build();
        Person amy = Person.builder().id(UUID.randomUUID()).firstName("Amy").lastName("A").status(PersonStatus.ACTIVE).build();
        Person old = Person.builder().id(UUID.randomUUID()).firstName("Old").lastName("O").status(PersonStatus.ACTIVE).build();
        when(personRepository.findAllById(any())).thenReturn(List.of(zed, amy, old));
        TeamManagerAssignment day = assignment(amy, TeamManagerKind.MATCH);
        TeamManagerAssignment standing = assignment(zed, TeamManagerKind.SEASON);
        TeamManagerAssignment ended = assignment(old, TeamManagerKind.SEASON);
        when(assignmentRepository.findByTeamId(team.getId())).thenReturn(List.of(ended, day, standing));
        org.mockito.Mockito.doReturn(List.of(
                new TeamManagerAccess.Held(ended, false, Instant.parse("2020-01-01T00:00:00Z")),
                new TeamManagerAccess.Held(day, true, null),
                new TeamManagerAccess.Held(standing, true, null))).when(teamManagerAccess).evaluate(any());

        List<TeamManagerAssignmentDto> rows = service.list(caller, clubId, team.getId());

        assertThat(rows).extracting(TeamManagerAssignmentDto::name).containsExactly("Zed Z", "Amy A", "Old O");
        assertThat(rows.get(2).active()).isFalse();
    }

    @Test
    void listMarksTheCallersOwnAssignmentAsSelf() {
        newPerson = Person.builder().id(callerId).firstName("Me").lastName("Myself").status(PersonStatus.ACTIVE).build();
        when(personRepository.findAllById(any())).thenReturn(List.of(newPerson));
        when(assignmentRepository.findByTeamId(team.getId())).thenReturn(List.of(assignment(newPerson, TeamManagerKind.SEASON)));

        assertThat(service.list(caller, clubId, team.getId())).singleElement().satisfies(r -> assertThat(r.self()).isTrue());
    }

    @Test
    void listForATeamOfAnotherClubIs404() {
        Team foreign = Team.builder().id(UUID.randomUUID()).clubId(otherClubId).sectionId(sectionId).build();
        when(teamRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.list(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
    }

    private TeamManagerAssignment assignment(Person who, TeamManagerKind kind) {
        return TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(who.getId()).teamId(team.getId())
                .kind(kind).matchId(kind == TeamManagerKind.MATCH ? match.getId() : null)
                .seasonId(kind == TeamManagerKind.SEASON ? season.getId() : null).build();
    }

    // ------------------------------------------------------------------ leagueOptions

    @Test
    void leagueOptionsListsTheTeamsLeaguesInThatSeasonWithTheirLeagueSeasonIdSortedByName() {
        League alpha = League.builder().id(UUID.randomUUID()).clubId(clubId).name("alpha Cup").build();
        League foreign = League.builder().id(UUID.randomUUID()).clubId(otherClubId).name("Foreign").build();
        LeagueSeason alphaSeason = LeagueSeason.builder().id(UUID.randomUUID()).leagueId(alpha.getId()).seasonId(season.getId()).build();
        when(affiliationRepository.findByTeamIdIn(any())).thenReturn(List.of(
                LeagueAffiliation.builder().leagueId(league.getId()).teamId(team.getId()).seasonId(season.getId()).build(),
                LeagueAffiliation.builder().leagueId(alpha.getId()).teamId(team.getId()).seasonId(season.getId()).build(),
                LeagueAffiliation.builder().leagueId(foreign.getId()).teamId(team.getId()).seasonId(season.getId()).build(),
                LeagueAffiliation.builder().leagueId(UUID.randomUUID()).teamId(team.getId()).seasonId(UUID.randomUUID()).build()));
        when(leagueSeasonRepository.findByLeagueIdInAndSeasonIdIn(anyCollection(), anyCollection()))
                .thenReturn(List.of(leagueSeason, alphaSeason));
        when(leagueRepository.findAllById(any())).thenReturn(List.of(league, alpha, foreign));

        List<TeamManagerLeagueOptionDto> options = service.leagueOptions(caller, clubId, team.getId(), season.getId());

        assertThat(options).extracting(TeamManagerLeagueOptionDto::leagueName).containsExactly("alpha Cup", "Premier League");
        assertThat(options.get(0).leagueSeasonId()).isEqualTo(alphaSeason.getId());
        verify(accessService).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);
    }

    @Test
    void leagueOptionsIsEmptyWhenTheTeamPlaysInNoLeagueThatSeason() {
        when(affiliationRepository.findByTeamIdIn(any())).thenReturn(List.of());

        assertThat(service.leagueOptions(caller, clubId, team.getId(), season.getId())).isEmpty();
    }

    @Test
    void leagueOptionsNeedsTeamsEditAndAStrangersTeamIs404() {
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);

        assertThatThrownBy(() -> service.leagueOptions(caller, clubId, team.getId(), season.getId())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.leagueOptions(caller, clubId, UUID.randomUUID(), season.getId())).isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ rule 22: recent people

    private Person person(String first, String last, String email, PersonStatus status) {
        return Person.builder().id(UUID.randomUUID()).firstName(first).lastName(last).email(email).status(status).build();
    }

    private void people(Person... all) {
        when(personRepository.findAllById(any())).thenAnswer(i -> {
            Set<UUID> wanted = new java.util.HashSet<>();
            ((Iterable<UUID>) i.getArgument(0)).forEach(wanted::add);
            return List.of(all).stream().filter(p -> wanted.contains(p.getId())).toList();
        });
    }

    private RoleAssignment clubGrant(Person p, RoleAssignmentRole role, ScopeType scope, UUID scopeId) {
        return RoleAssignment.builder().id(UUID.randomUUID()).personId(p.getId()).role(role).scopeType(scope).scopeId(scopeId).build();
    }

    private TeamManagerAssignment used(Person p) {
        return TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(p.getId()).teamId(team.getId())
                .kind(TeamManagerKind.SEASON).seasonId(season.getId()).build();
    }

    @Test
    void recentPeopleListsClubManagersFirstSortedByNameThenPeopleUsedBeforeNewestFirstWithTheSourceOnEach() {
        Person zoe = person("Zoe", "Admin", "zoe@x.test", PersonStatus.ACTIVE);
        Person adam = person("Adam", "Boss", "adam@x.test", PersonStatus.ACTIVE);
        Person newest = person("Nina", "New", "nina@x.test", PersonStatus.ACTIVE);
        Person older = person("Olly", "Old", "olly@x.test", PersonStatus.ACTIVE);
        people(zoe, adam, newest, older);
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId))
                .thenReturn(List.of(clubGrant(zoe, RoleAssignmentRole.CLUB_ADMIN, ScopeType.CLUB, clubId)));
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of(Section.builder().id(sectionId).clubId(clubId).build()));
        when(roleAssignmentRepository.findByScopeTypeAndScopeIdIn(eq(ScopeType.SECTION), anyCollection()))
                .thenReturn(List.of(clubGrant(adam, RoleAssignmentRole.MANAGER, ScopeType.SECTION, sectionId)));
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(used(newest), used(older)));
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);

        List<TeamManagerPersonDto> result = service.recentPeople(caller, clubId);

        assertThat(result).extracting(TeamManagerPersonDto::firstName).containsExactly("Adam", "Zoe", "Nina", "Olly");
        assertThat(result).extracting(TeamManagerPersonDto::source)
                .containsExactly("CLUB_MANAGER", "CLUB_MANAGER", "USED_BEFORE", "USED_BEFORE");
        assertThat(result.get(0).email()).isEqualTo("adam@x.test");
    }

    @Test
    void aClubManagerWhoWasAlsoUsedBeforeAppearsOnceAsAClubManager() {
        Person both = person("Bea", "Both", "bea@x.test", PersonStatus.ACTIVE);
        people(both);
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId))
                .thenReturn(List.of(clubGrant(both, RoleAssignmentRole.CLUB_ADMIN, ScopeType.CLUB, clubId)));
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(used(both), used(both)));
        when(accessService.can(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(true);

        List<TeamManagerPersonDto> result = service.recentPeople(caller, clubId);

        assertThat(result).singleElement().satisfies(p -> assertThat(p.source()).isEqualTo("CLUB_MANAGER"));
    }

    @Test
    void aPersonUsedSeveralTimesAppearsOnceAndOnlyTheNewestThirtyAreOffered() {
        List<Person> all = new ArrayList<>();
        List<TeamManagerAssignment> history = new ArrayList<>();
        for (int i = 0; i < 35; i++) {
            Person p = person("P" + i, "Used", "p" + i + "@x.test", PersonStatus.ACTIVE);
            all.add(p);
            history.add(used(p));
            history.add(used(p)); // used twice
        }
        people(all.toArray(new Person[0]));
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId)).thenReturn(List.of());
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(history);
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);

        List<TeamManagerPersonDto> result = service.recentPeople(caller, clubId);

        assertThat(result).hasSize(30);
        assertThat(result).extracting(TeamManagerPersonDto::email).doesNotHaveDuplicates();
        assertThat(result.get(0).firstName()).isEqualTo("P0");
        assertThat(result.get(29).firstName()).isEqualTo("P29");
    }

    @Test
    void suspendedAndEmailLessPeopleAreNeverOffered() {
        Person suspended = person("Sue", "Suspended", "sue@x.test", PersonStatus.SUSPENDED);
        Person noEmail = person("Nick", "NoEmail", null, PersonStatus.ACTIVE);
        Person blank = person("Bill", "Blank", "  ", PersonStatus.ACTIVE);
        Person fine = person("Fay", "Fine", "fay@x.test", PersonStatus.ACTIVE);
        people(suspended, noEmail, blank, fine);
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId)).thenReturn(List.of(
                clubGrant(suspended, RoleAssignmentRole.CLUB_ADMIN, ScopeType.CLUB, clubId),
                clubGrant(noEmail, RoleAssignmentRole.CLUB_ADMIN, ScopeType.CLUB, clubId)));
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(used(blank), used(suspended), used(fine)));
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);

        assertThat(service.recentPeople(caller, clubId)).extracting(TeamManagerPersonDto::firstName).containsExactly("Fay");
    }

    @Test
    void onlyClubAdminAndManagerGrantsCountAsClubManagers() {
        Person player = person("Pam", "Player", "pam@x.test", PersonStatus.ACTIVE);
        people(player);
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId))
                .thenReturn(List.of(clubGrant(player, RoleAssignmentRole.PLAYER, ScopeType.CLUB, clubId)));
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of());
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);

        assertThat(service.recentPeople(caller, clubId)).isEmpty();
    }

    @Test
    void aSectionScopedCallerNeverSeesClubWideManagersOrPeopleAssignedOnTeamsOutsideTheirSections() {
        UUID otherSectionId = UUID.randomUUID();
        Team outside = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(otherSectionId).name("U13").build();
        Person clubWide = person("Cleo", "ClubWide", "cleo@x.test", PersonStatus.ACTIVE);
        Person mine = person("Mia", "Mine", "mia@x.test", PersonStatus.ACTIVE);
        Person elsewhere = person("Eli", "Elsewhere", "eli@x.test", PersonStatus.ACTIVE);
        Person inside = person("Ian", "Inside", "ian@x.test", PersonStatus.ACTIVE);
        people(clubWide, mine, elsewhere, inside);
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(accessService.sectionIdsFor(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(Optional.of(Set.of(sectionId)));
        when(accessService.sectionIdsFor(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(Optional.of(Set.of()));
        // The club-wide grants are never even read for this caller; only grants in their own section are.
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of(
                Section.builder().id(sectionId).clubId(clubId).build(), Section.builder().id(otherSectionId).clubId(clubId).build()));
        when(roleAssignmentRepository.findByScopeTypeAndScopeIdIn(eq(ScopeType.SECTION), eq(List.of(sectionId))))
                .thenReturn(List.of(clubGrant(mine, RoleAssignmentRole.MANAGER, ScopeType.SECTION, sectionId)));
        TeamManagerAssignment elsewhereAssignment = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId)
                .personId(elsewhere.getId()).teamId(outside.getId()).kind(TeamManagerKind.SEASON).seasonId(season.getId()).build();
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(elsewhereAssignment, used(inside)));
        when(teamRepository.findAllById(any())).thenReturn(List.of(team, outside));

        List<TeamManagerPersonDto> result = service.recentPeople(caller, clubId);

        assertThat(result).extracting(TeamManagerPersonDto::email).containsExactly("mia@x.test", "ian@x.test");
        verify(roleAssignmentRepository, never()).findByScopeTypeAndScopeId(eq(ScopeType.CLUB), any());
    }

    @Test
    void recentPeopleIsOpenToSelectionManageOrTeamsEditAndRefusesEveryoneElse() {
        when(roleAssignmentRepository.findByScopeTypeAndScopeId(any(), any())).thenReturn(List.of());
        when(sectionRepository.findByClubId(clubId)).thenReturn(List.of());
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of());

        assertThatThrownBy(() -> service.recentPeople(caller, clubId)).isInstanceOf(AccessDeniedException.class);

        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        assertThat(service.recentPeople(caller, clubId)).isEmpty();

        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(false);
        when(accessService.can(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(true);
        assertThat(service.recentPeople(caller, clubId)).isEmpty();
    }

    @Test
    void theRecentPeopleRowCarriesNameEmailAndSourceOnly() {
        assertThat(TeamManagerPersonDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("firstName", "lastName", "email", "source");
    }

    // ------------------------------------------------------------------ remove and notes

    @Test
    void removeDeletesAnotherPersonsAssignmentAfterThePermissionForItsKind() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.MATCH);
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));

        service.remove(caller, clubId, a.getId());

        verify(accessService).assertCan(caller, clubId, Permission.SELECTION_MANAGE, sectionId);
        verify(assignmentRepository).delete(a);
    }

    @Test
    void removingASeasonAssignmentNeedsTeamsEdit() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.SEASON);
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);

        assertThatThrownBy(() -> service.remove(caller, clubId, a.getId())).isInstanceOf(AccessDeniedException.class);

        verify(assignmentRepository, never()).delete(any(TeamManagerAssignment.class));
    }

    @Test
    void aPersonCanRemoveTheirOwnAssignment() {
        Person me = person("Me", "Myself", "me@x.test", PersonStatus.ACTIVE);
        me.setId(callerId);
        TeamManagerAssignment own = assignment(me, TeamManagerKind.SEASON);
        when(assignmentRepository.findById(own.getId())).thenReturn(Optional.of(own));

        service.remove(caller, clubId, own.getId());

        verify(assignmentRepository).delete(own);
    }

    @Test
    void anAssignmentOfAnotherClubOrNoneAtAllIs404ForRemoveNotesAndUpdate() {
        TeamManagerAssignment foreign = assignment(newPerson, TeamManagerKind.SEASON);
        foreign.setClubId(otherClubId);
        when(assignmentRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));
        UUID missing = UUID.randomUUID();
        UpdateTeamManagerNotesRequest body = new UpdateTeamManagerNotesRequest(List.of("a"));

        assertThatThrownBy(() -> service.remove(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.notes(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.updateNotes(caller, clubId, missing, body)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void updateNotesReplacesTheNotesAndAnEmptyListClearsThem() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.MATCH);
        a.setNotes("old");
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));

        assertThat(service.updateNotes(caller, clubId, a.getId(), new UpdateTeamManagerNotesRequest(List.of("one", "", "two"))).notes())
                .containsExactly("one", "two");
        assertThat(a.getNotes()).isEqualTo("one\ntwo");

        assertThat(service.updateNotes(caller, clubId, a.getId(), new UpdateTeamManagerNotesRequest(List.of()))
                .notes()).isEmpty();
        assertThat(a.getNotes()).isNull();
    }

    @Test
    void updateNotesOverTheLimitsIs400AndTheOldNotesStay() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.MATCH);
        a.setNotes("keep me");
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));

        assertThatThrownBy(() -> service.updateNotes(caller, clubId, a.getId(),
                new UpdateTeamManagerNotesRequest(java.util.Collections.nCopies(11, "a")))).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.updateNotes(caller, clubId, a.getId(),
                new UpdateTeamManagerNotesRequest(List.of("x".repeat(201))))).isInstanceOf(ValidationException.class);

        assertThat(a.getNotes()).isEqualTo("keep me");
    }

    @Test
    void updateNotesAndReadNotesNeedThePermissionOfTheAssignmentsKind() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.SEASON);
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));
        doThrow(new AccessDeniedException("no")).when(accessService).assertCan(caller, clubId, Permission.TEAMS_EDIT, sectionId);

        assertThatThrownBy(() -> service.notes(caller, clubId, a.getId())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.updateNotes(caller, clubId, a.getId(), new UpdateTeamManagerNotesRequest(List.of("a"))))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void readNotesReturnsTheBulletsInOrder() {
        TeamManagerAssignment a = assignment(newPerson, TeamManagerKind.MATCH);
        a.setNotes("Meet at 8\nToss at 9");
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));

        assertThat(service.notes(caller, clubId, a.getId()).notes()).containsExactly("Meet at 8", "Toss at 9");
    }

    // ------------------------------------------------------------------ Notes Used Before

    private TeamManagerAssignment withNotes(UUID teamId, String notes, String createdAt) {
        return TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(UUID.randomUUID()).teamId(teamId)
                .kind(TeamManagerKind.SEASON).seasonId(season.getId()).notes(notes).createdAt(Instant.parse(createdAt)).build();
    }

    @Test
    void recentNotesMergeDuplicatesCaseInsensitivelyKeepingTheNewestSpellingAndOrderSameTeamThenNewestThenMostUsed() {
        Team other = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(sectionId).name("2nd XI").build();
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(
                withNotes(other.getId(), "Bring Water\nUmpires at 9", "2031-03-03T10:00:00Z"),
                withNotes(other.getId(), "bring water\n  Toss at 9  ", "2031-03-02T10:00:00Z"),
                withNotes(team.getId(), "Meet at 8", "2031-03-01T10:00:00Z"),
                withNotes(team.getId(), null, "2031-03-04T10:00:00Z")));

        List<RecentNoteDto> result = service.recentNotes(caller, clubId, team.getId());

        assertThat(result).containsExactly(
                new RecentNoteDto("Meet at 8", true),
                new RecentNoteDto("Bring Water", false),
                new RecentNoteDto("Umpires at 9", false),
                new RecentNoteDto("Toss at 9", false));
    }

    @Test
    void recentNotesBreakATieOnRecencyByUseCountAndWorkWithoutATeam() {
        when(accessService.can(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(true);
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(
                withNotes(team.getId(), "A\nB", "2031-03-03T10:00:00Z"),
                withNotes(team.getId(), "B", "2031-03-03T10:00:00Z"),
                withNotes(team.getId(), "A", "2031-01-01T10:00:00Z")));

        List<RecentNoteDto> result = service.recentNotes(caller, clubId, null);

        assertThat(result).extracting(RecentNoteDto::text).containsExactly("A", "B");
        assertThat(result).extracting(RecentNoteDto::sameTeam).containsOnly(false);
    }

    @Test
    void recentNotesAreCappedAtFifty() {
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        List<TeamManagerAssignment> history = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            history.add(withNotes(team.getId(), "n" + i + "a\nn" + i + "b\nn" + i + "c\nn" + i + "d\nn" + i + "e", "2031-03-01T10:00:00Z"));
        }
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(history);

        assertThat(service.recentNotes(caller, clubId, team.getId())).hasSize(50);
    }

    @Test
    void aSectionScopedCallerOnlySeesNotesOfAssignmentsOnTeamsInTheirSections() {
        UUID otherSectionId = UUID.randomUUID();
        Team outside = Team.builder().id(UUID.randomUUID()).clubId(clubId).sectionId(otherSectionId).name("U13").build();
        when(accessService.can(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(true);
        when(accessService.sectionIdsFor(caller, clubId, Permission.SELECTION_MANAGE)).thenReturn(Optional.of(Set.of(sectionId)));
        when(accessService.sectionIdsFor(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(Optional.of(Set.of()));
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of(
                withNotes(outside.getId(), "Secret juniors note", "2031-03-03T10:00:00Z"),
                withNotes(team.getId(), "Seniors note", "2031-03-02T10:00:00Z")));
        when(teamRepository.findAllById(any())).thenReturn(List.of(team, outside));

        assertThat(service.recentNotes(caller, clubId, null)).extracting(RecentNoteDto::text).containsExactly("Seniors note");
    }

    @Test
    void recentNotesNeedSelectTeamOrEditTeamAndA404ForATeamOfAnotherClub() {
        when(assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId)).thenReturn(List.of());
        assertThatThrownBy(() -> service.recentNotes(caller, clubId, team.getId())).isInstanceOf(AccessDeniedException.class);

        when(accessService.can(caller, clubId, Permission.TEAMS_EDIT)).thenReturn(true);
        assertThat(service.recentNotes(caller, clubId, team.getId())).isEmpty();

        Team foreign = Team.builder().id(UUID.randomUUID()).clubId(otherClubId).sectionId(sectionId).name("X").build();
        when(teamRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));
        assertThatThrownBy(() -> service.recentNotes(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.recentNotes(caller, clubId, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }
}
