package com.cricketlegend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.dto.AddScorerRequest;
import com.cricketlegend.dto.AddScorerResultDto;
import com.cricketlegend.dto.ScorerAssignmentDto;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.exception.LinkRateLimitedException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.mapper.ScorerAssignmentMapper;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.service.impl.ScorerAssignmentServiceImpl;
import com.cricketlegend.service.support.InvitationLimiter;
import com.cricketlegend.service.support.ScorerAccess;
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

/**
 * docs/specs/165 rules 1, 8, 9 and 11: one test per rule of {@link ScorerAssignmentServiceImpl}, against mocked collaborators
 * (the real section reach is proved against a database in ScorerAssignmentControllerIntegrationTest).
 */
class ScorerAssignmentServiceImplTest {

    private final AccessService accessService = mock(AccessService.class);
    private final ScorerAssignmentRepository assignmentRepository = mock(ScorerAssignmentRepository.class);
    private final MatchRepository matchRepository = mock(MatchRepository.class);
    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final PersonService personService = mock(PersonService.class);
    private final KeycloakProvisioningService keycloak = mock(KeycloakProvisioningService.class);
    private final ScorerEmailService emailService = mock(ScorerEmailService.class);
    private final InvitationLimiter limiter = mock(InvitationLimiter.class);
    private final ScorerAccess scorerAccess = mock(ScorerAccess.class);

    private final UUID clubId = UUID.randomUUID();
    private final UUID otherClubId = UUID.randomUUID();
    private final UUID homeSection = UUID.randomUUID();
    private final UUID awaySection = UUID.randomUUID();
    private final UUID callerId = UUID.randomUUID();
    private final UUID homeTeamId = UUID.randomUUID();
    private final UUID awayTeamId = UUID.randomUUID();
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);

    private Match match;
    private Person newPerson;
    private ScorerAssignmentServiceImpl service;
    private final List<ScorerAssignment> saved = new ArrayList<>();

    @BeforeEach
    void setUp() {
        service = new ScorerAssignmentServiceImpl(
                accessService, assignmentRepository, Mappers.getMapper(ScorerAssignmentMapper.class), matchRepository,
                personRepository, personService, keycloak, emailService, limiter, scorerAccess);
        match = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(homeTeamId).awayTeamId(awayTeamId)
                .seasonId(UUID.randomUUID()).matchDate(Instant.parse("2031-06-01T12:00:00Z")).active(true).build();
        newPerson = Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Stand").email("sam@example.com")
                .status(PersonStatus.PENDING).build();

        lenient().when(accessService.resolveCurrentPersonId(caller)).thenReturn(callerId);
        lenient().when(accessService.resolveMatchSectionIds(clubId, homeTeamId, awayTeamId)).thenReturn(Set.of(homeSection, awaySection));
        lenient().when(matchRepository.findById(match.getId())).thenReturn(Optional.of(match));
        lenient().when(personService.findOrCreatePerson(any(), any(), any(), any())).thenReturn(newPerson);
        lenient().when(assignmentRepository.findByPersonIdAndMatchId(any(), any())).thenReturn(Optional.empty());
        lenient().when(assignmentRepository.save(any(ScorerAssignment.class))).thenAnswer(i -> {
            ScorerAssignment a = i.getArgument(0);
            if (a.getId() == null) {
                a.setId(UUID.randomUUID());
            }
            if (saved.stream().noneMatch(x -> x == a)) {
                saved.add(a); // add() saves a second time after the invitation, so count each assignment once
            }
            return a;
        });
        lenient().when(scorerAccess.evaluate(any())).thenAnswer(i -> i.<List<ScorerAssignment>>getArgument(0).stream()
                .map(a -> new ScorerAccess.Held(a, true, null)).toList());
        lenient().when(personRepository.findAllById(any())).thenReturn(List.of(newPerson));
    }

    private AddScorerRequest request() {
        return new AddScorerRequest("Sam@Example.com ", " Sam ", " Stand ");
    }

    // ------------------------------------------------------------------ rule 8: who can assign

    @Test
    void assigningNeedsSelectionManageOrMatchesEditThroughTheSectionOfEitherSide() {
        service.add(caller, clubId, match.getId(), request());

        verify(accessService).assertCanAnySection(caller, clubId, Permission.SELECTION_MANAGE, Set.of(homeSection, awaySection));
        verify(accessService, never()).assertCanAnySection(any(), any(), eq(Permission.MATCHES_EDIT), any());
    }

    @Test
    void aMatchesEditHolderWithoutSelectionManageCanStillAssign() {
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(caller, clubId, Permission.SELECTION_MANAGE, Set.of(homeSection, awaySection));

        assertThat(service.add(caller, clubId, match.getId(), request()).assignment().name()).isEqualTo("Sam Stand");

        verify(accessService).assertCanAnySection(caller, clubId, Permission.MATCHES_EDIT, Set.of(homeSection, awaySection));
    }

    @Test
    void aCallerWithNeitherPermissionInReachIs403AndNothingIsCreatedOrInvited() {
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), any(Permission.class), any());

        assertThatThrownBy(() -> service.add(caller, clubId, match.getId(), request())).isInstanceOf(AccessDeniedException.class);

        assertThat(saved).isEmpty();
        verify(limiter, never()).assertWithinLimit(any());
        verify(personService, never()).findOrCreatePerson(any(), any(), any(), any());
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void aMatchOfAnotherClubOrAnUnknownMatchIs404BeforeAnyPermissionCheck() {
        Match foreign = Match.builder().id(UUID.randomUUID()).clubId(otherClubId).homeTeamId(homeTeamId)
                .seasonId(UUID.randomUUID()).matchDate(Instant.now()).active(true).build();
        when(matchRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.add(caller, clubId, foreign.getId(), request())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.add(caller, clubId, UUID.randomUUID(), request())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.list(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        verify(accessService, never()).assertCanAnySection(any(), any(), any(), any());
    }

    @Test
    void listingNeedsAViewPermissionThroughEitherSide() {
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), eq(Permission.SELECTION_VIEW), any());

        service.list(caller, clubId, match.getId());

        verify(accessService).assertCanAnySection(caller, clubId, Permission.MATCHES_VIEW, Set.of(homeSection, awaySection));

        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), eq(Permission.MATCHES_VIEW), any());
        assertThatThrownBy(() -> service.list(caller, clubId, match.getId())).isInstanceOf(AccessDeniedException.class);
    }

    // ------------------------------------------------------------------ rule 9: invitations

    @Test
    void theInvitationLimitIsCheckedBeforeAPersonIsCreatedAndA429NothingSaved() {
        doThrow(new LinkRateLimitedException(3600)).when(limiter).assertWithinLimit(clubId);

        assertThatThrownBy(() -> service.add(caller, clubId, match.getId(), request())).isInstanceOf(LinkRateLimitedException.class);

        assertThat(saved).isEmpty();
        verify(personService, never()).findOrCreatePerson(any(), any(), any(), any());
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void aPersonWithNoAccountGetsExactlyOneInvitationAndTheAssignmentIsMarkedInvited() {
        AddScorerResultDto result = service.add(caller, clubId, match.getId(), request());

        verify(limiter).assertWithinLimit(clubId);
        verify(keycloak, times(1)).provisionAccount(newPerson);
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

        AddScorerResultDto result = service.add(caller, clubId, match.getId(), request());

        verify(keycloak, never()).provisionAccount(any());
        verify(emailService).sendAfterCommit(saved.get(0).getId());
        assertThat(result.accountExisted()).isTrue();
        assertThat(result.invitationSent()).isFalse();
        assertThat(saved.get(0).getInvitationSentAt()).isNull();
    }

    @Test
    void aPersonProvisionedBeforeButNotYetLoggedInCountsAsAnExistingAccountSoNoSecondInvitationGoesOut() {
        newPerson.setKeycloakProvisionedAt(Instant.now().minusSeconds(3600));

        AddScorerResultDto result = service.add(caller, clubId, match.getId(), request());

        verify(keycloak, never()).provisionAccount(any());
        assertThat(result.accountExisted()).isTrue();
    }

    @Test
    void aKeycloakFailureKeepsTheAssignmentAndSaysTheInvitationFailed() {
        doThrow(new KeycloakProvisioningException("down", new RuntimeException("boom"))).when(keycloak).provisionAccount(newPerson);

        AddScorerResultDto result = service.add(caller, clubId, match.getId(), request());

        assertThat(saved).hasSize(1);
        assertThat(result.invitationFailed()).isTrue();
        assertThat(result.invitationSent()).isFalse();
        assertThat(saved.get(0).getInvitationSentAt()).isNull();
        assertThat(newPerson.getKeycloakProvisionedAt()).isNull();
    }

    @Test
    void theEmailIsLowerCasedAndTheNamesTrimmedAndTheGranterAndMatchAreRecorded() {
        service.add(caller, clubId, match.getId(), request());

        verify(personService).findOrCreatePerson("Sam", "Stand", "sam@example.com", null);
        assertThat(saved.get(0).getClubId()).isEqualTo(clubId);
        assertThat(saved.get(0).getMatchId()).isEqualTo(match.getId());
        assertThat(saved.get(0).getGrantedByPersonId()).isEqualTo(callerId);
        assertThat(saved.get(0).getPersonId()).isEqualTo(newPerson.getId());
    }

    // ------------------------------------------------------------------ rule 1 and 9: suspended, duplicate, several

    @Test
    void aSuspendedPersonCannotBeAssignedAndNothingIsSaved() {
        newPerson.setStatus(PersonStatus.SUSPENDED);

        assertThatThrownBy(() -> service.add(caller, clubId, match.getId(), request())).isInstanceOf(ConflictException.class);

        assertThat(saved).isEmpty();
        verify(keycloak, never()).provisionAccount(any());
        verify(emailService, never()).sendAfterCommit(any());
    }

    @Test
    void theSamePersonOnTheSameMatchTwiceIsA409NamingThePersonAndNothingIsSaved() {
        when(assignmentRepository.findByPersonIdAndMatchId(newPerson.getId(), match.getId()))
                .thenReturn(Optional.of(ScorerAssignment.builder().id(UUID.randomUUID()).build()));

        assertThatThrownBy(() -> service.add(caller, clubId, match.getId(), request()))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("Sam Stand")
                .hasMessageContaining("Match Scorer");

        assertThat(saved).isEmpty();
        verify(keycloak, never()).provisionAccount(any());
    }

    @Test
    void severalScorersMayBeAssignedToOneMatch() {
        Person second = Person.builder().id(UUID.randomUUID()).firstName("Tina").lastName("Two").email("tina@example.com")
                .status(PersonStatus.ACTIVE).keycloakUserId("kc-tina").build();
        when(personService.findOrCreatePerson(any(), any(), any(), any())).thenReturn(newPerson, second);

        service.add(caller, clubId, match.getId(), request());
        service.add(caller, clubId, match.getId(), new AddScorerRequest("tina@example.com", "Tina", "Two"));

        assertThat(saved).extracting(ScorerAssignment::getMatchId).containsExactly(match.getId(), match.getId());
        assertThat(saved).extracting(ScorerAssignment::getPersonId).containsExactly(newPerson.getId(), second.getId());
    }

    // ------------------------------------------------------------------ remove

    private ScorerAssignment existing(UUID personId) {
        ScorerAssignment a = ScorerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).matchId(match.getId()).personId(personId).build();
        when(assignmentRepository.findById(a.getId())).thenReturn(Optional.of(a));
        return a;
    }

    @Test
    void removingDeletesTheAssignmentAfterThePermissionCheckThroughEitherSide() {
        ScorerAssignment a = existing(newPerson.getId());

        service.remove(caller, clubId, a.getId());

        verify(accessService).assertCanAnySection(caller, clubId, Permission.SELECTION_MANAGE, Set.of(homeSection, awaySection));
        verify(assignmentRepository).delete(a);
    }

    @Test
    void aPersonMayRemoveTheirOwnAssignmentWithNoConflict() {
        ScorerAssignment own = existing(callerId);
        when(personRepository.findAllById(any())).thenReturn(List.of(Person.builder().id(callerId).firstName("Casey")
                .lastName("Caller").status(PersonStatus.ACTIVE).build()));

        service.remove(caller, clubId, own.getId());

        verify(assignmentRepository).delete(own);
    }

    @Test
    void removingWithoutPermissionIs403AndKeepsTheAssignment() {
        ScorerAssignment a = existing(newPerson.getId());
        doThrow(new AccessDeniedException("no")).when(accessService)
                .assertCanAnySection(eq(caller), eq(clubId), any(Permission.class), any());

        assertThatThrownBy(() -> service.remove(caller, clubId, a.getId())).isInstanceOf(AccessDeniedException.class);

        verify(assignmentRepository, never()).delete(any(ScorerAssignment.class));
    }

    @Test
    void anAssignmentOfAnotherClubOrAnUnknownOneIs404() {
        ScorerAssignment foreign = ScorerAssignment.builder().id(UUID.randomUUID()).clubId(otherClubId).matchId(match.getId())
                .personId(newPerson.getId()).build();
        when(assignmentRepository.findById(foreign.getId())).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.remove(caller, clubId, foreign.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.remove(caller, clubId, UUID.randomUUID())).isInstanceOf(NotFoundException.class);
        verify(assignmentRepository, never()).delete(any(ScorerAssignment.class));
    }

    // ------------------------------------------------------------------ list

    @Test
    void theListSortsActiveFirstThenByNameMarksTheCallersOwnRowAndCarriesNoEmailOrPhone() {
        Person ann = Person.builder().id(UUID.randomUUID()).firstName("Ann").lastName("Ended").status(PersonStatus.ACTIVE).build();
        Person zed = Person.builder().id(UUID.randomUUID()).firstName("Zed").lastName("Active").status(PersonStatus.ACTIVE).build();
        Person me = Person.builder().id(callerId).firstName("Bea").lastName("Active").status(PersonStatus.ACTIVE).build();
        ScorerAssignment aAnn = ScorerAssignment.builder().id(UUID.randomUUID()).matchId(match.getId()).personId(ann.getId()).build();
        ScorerAssignment aZed = ScorerAssignment.builder().id(UUID.randomUUID()).matchId(match.getId()).personId(zed.getId()).build();
        ScorerAssignment aMe = ScorerAssignment.builder().id(UUID.randomUUID()).matchId(match.getId()).personId(me.getId()).build();
        when(assignmentRepository.findByMatchId(match.getId())).thenReturn(List.of(aAnn, aZed, aMe));
        when(personRepository.findAllById(any())).thenReturn(List.of(ann, zed, me));
        org.mockito.Mockito.doReturn(List.of(
                new ScorerAccess.Held(aAnn, false, Instant.parse("2031-01-01T00:00:00Z")),
                new ScorerAccess.Held(aZed, true, Instant.parse("2031-06-02T12:00:00Z")),
                new ScorerAccess.Held(aMe, true, Instant.parse("2031-06-02T12:00:00Z")))).when(scorerAccess).evaluate(any());

        List<ScorerAssignmentDto> rows = service.list(caller, clubId, match.getId());

        assertThat(rows).extracting(ScorerAssignmentDto::name).containsExactly("Bea Active", "Zed Active", "Ann Ended");
        assertThat(rows).extracting(ScorerAssignmentDto::self).containsExactly(true, false, false);
        assertThat(rows).extracting(ScorerAssignmentDto::active).containsExactly(true, true, false);
        assertThat(ScorerAssignmentDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("id", "matchId", "name", "invited", "active", "activeUntil", "self");
    }

    @Test
    void anEmptyMatchListsNothingWithoutLoadingPeople() {
        when(assignmentRepository.findByMatchId(match.getId())).thenReturn(List.of());

        assertThat(service.list(caller, clubId, match.getId())).isEmpty();
        verify(personRepository, never()).findAllById(any());
    }
}
