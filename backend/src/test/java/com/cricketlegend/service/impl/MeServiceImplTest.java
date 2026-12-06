package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.RoleAssignmentRole;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.dto.MeAccessDto;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Unit tests for MeServiceImpl per docs/specs/016-keycloak-account-provisioning.md's Test Plan
 * ("MeServiceImplTest (new)"). Package placement follows
 * docs/plans/016-keycloak-account-provisioning.md's Flag #5 (com.cricketlegend.service.impl,
 * matching AdminIdentityServiceImplTest's newer convention).
 */
@ExtendWith(MockitoExtension.class)
class MeServiceImplTest {

    @Mock
    private PersonRepository personRepository;

    @Mock
    private RoleAssignmentRepository roleAssignmentRepository;

    @Mock
    private AccessService accessService;

    @Mock
    private com.cricketlegend.service.support.ProfileResolver profileResolver;
    @Mock
    private com.cricketlegend.service.support.SignInLock signInLock;

    @Mock
    private com.cricketlegend.service.WelcomeEmailService welcomeEmailService;

    private MeServiceImpl meService;

    @BeforeEach
    void setUp() {
        meService = new MeServiceImpl(personRepository, roleAssignmentRepository, accessService, profileResolver, signInLock,
                welcomeEmailService, true);
    }

    // Defaults email_verified to true — every existing test here exercises the legitimate,
    // already-verified invite flow (KeycloakProvisioningServiceImpl.provisionAccount now requires
    // VERIFY_EMAIL alongside UPDATE_PASSWORD in the same invite link). The unverified case gets
    // its own explicit test below.
    private Jwt jwtWithEmail(String subject, String email) {
        return jwtWithEmail(subject, email, true);
    }

    private Jwt jwtWithEmail(String subject, String email, boolean emailVerified) {
        Jwt.Builder builder = Jwt.withTokenValue("token")
                .header("alg", "none")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("sub", subject);
        if (email != null) {
            builder.claim("email", email).claim("email_verified", emailVerified);
        }
        return builder.build();
    }

    private Person person(UUID id, PersonStatus status) {
        Person person = new Person();
        person.setId(id);
        person.setFirstName("Jane");
        person.setLastName("Doe");
        person.setEmail("jane.doe@example.com");
        person.setStatus(status);
        return person;
    }

    @Test
    void aCallerAlreadyResolvableByKeycloakUserIdIsReturnedViaTheFastPathWithNoEmailLookupOrWrite() {
        String subject = "11111111-1111-1111-1111-111111111111";
        Person person = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, "jane.doe@example.com");
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(person));
        when(roleAssignmentRepository.findByPersonId(person.getId())).thenReturn(List.of());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.personId()).isEqualTo(person.getId());
        assertThat(result.personStatus()).isEqualTo(PersonStatus.ACTIVE);
        verify(personRepository, never()).findByEmailIgnoreCase(any());
        verify(personRepository, never()).save(any());
    }

    @Test
    void aCallerOnlyResolvableByEmailGetsKeycloakUserIdSetAndPendingFlippedToActive() {
        String subject = "22222222-2222-2222-2222-222222222222";
        String email = "jane.doe@example.com";
        Person pendingPerson = person(UUID.randomUUID(), PersonStatus.PENDING);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, email);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(pendingPerson));
        when(personRepository.save(pendingPerson)).thenReturn(pendingPerson);
        when(roleAssignmentRepository.findByPersonId(pendingPerson.getId())).thenReturn(List.of());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(pendingPerson.getKeycloakUserId()).isEqualTo(subject);
        assertThat(pendingPerson.getStatus()).isEqualTo(PersonStatus.ACTIVE);
        assertThat(result.personId()).isEqualTo(pendingPerson.getId());
        assertThat(result.personStatus()).isEqualTo(PersonStatus.ACTIVE);
        verify(personRepository).save(pendingPerson);
    }

    @Test
    void aCallerResolvableByEmailWhoIsAlreadyActiveIsLeftUntouchedNotReset() {
        // MeServiceImpl.bridgeByEmail only flips PENDING -> ACTIVE; an already-ACTIVE Person found
        // by email (e.g. a second-device first login) still has keycloakUserId set and is still
        // saved (the method always sets keycloakUserId and always calls save), but its status is
        // never touched or "reset" — it was already ACTIVE and stays exactly that.
        String subject = "33333333-3333-3333-3333-333333333333";
        String email = "jane.doe@example.com";
        Person activePerson = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, email);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(activePerson));
        when(personRepository.save(activePerson)).thenReturn(activePerson);
        when(roleAssignmentRepository.findByPersonId(activePerson.getId())).thenReturn(List.of());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(activePerson.getStatus()).isEqualTo(PersonStatus.ACTIVE);
        assertThat(result.personStatus()).isEqualTo(PersonStatus.ACTIVE);
    }

    @Test
    void noPersonResolvableAtAllReturnsNullPersonIdAndStatusWithoutThrowing() {
        String subject = "44444444-4444-4444-4444-444444444444";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, "unknown@example.com");
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("unknown@example.com")).thenReturn(Optional.empty());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.personId()).isNull();
        assertThat(result.personStatus()).isNull();
        assertThat(result.clubAdminClubIds()).isEmpty();
        verify(personRepository, never()).save(any());
        verify(roleAssignmentRepository, never()).findByPersonId(any());
    }

    @Test
    void noEmailClaimOnTheJwtReturnsNullPersonIdWithoutThrowing() {
        String subject = "55555555-5555-5555-5555-555555555555";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, null);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.personId()).isNull();
        assertThat(result.personStatus()).isNull();
        verify(personRepository, never()).findByEmailIgnoreCase(any());
    }

    @Test
    void anUnverifiedEmailClaimIsNeverBridgedEvenWhenAMatchingPersonExists() {
        // Without this, an attacker able to influence an unverified email claim (self-registration,
        // a social IdP, any future login option beyond today's admin-provisioned-only accounts)
        // could bind their own Keycloak account to someone else's still-PENDING Person and inherit
        // that Person's RoleAssignment grant before the real invitee ever logs in.
        String subject = "99999999-9999-9999-9999-999999999999";
        String email = "jane.doe@example.com";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, email, false);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.personId()).isNull();
        assertThat(result.personStatus()).isNull();
        verify(personRepository, never()).findByEmailIgnoreCase(any());
        verify(personRepository, never()).save(any());
    }

    @Test
    void clubAdminClubIdsIncludesOnlyClubAdminScopedToClubRowsExcludingManagerAndPlayerGrants() {
        String subject = "66666666-6666-6666-6666-666666666666";
        Person person = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        UUID clubAdminClubId = UUID.randomUUID();
        UUID managerScopeId = UUID.randomUUID();
        UUID playerScopeId = UUID.randomUUID();
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, "jane.doe@example.com");
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(person));
        when(roleAssignmentRepository.findByPersonId(person.getId()))
                .thenReturn(List.of(
                        RoleAssignment.builder()
                                .personId(person.getId())
                                .role(RoleAssignmentRole.CLUB_ADMIN)
                                .scopeType(ScopeType.CLUB)
                                .scopeId(clubAdminClubId)
                                .build(),
                        RoleAssignment.builder()
                                .personId(person.getId())
                                .role(RoleAssignmentRole.MANAGER)
                                .scopeType(ScopeType.SECTION)
                                .scopeId(managerScopeId)
                                .build(),
                        RoleAssignment.builder()
                                .personId(person.getId())
                                .role(RoleAssignmentRole.PLAYER)
                                .scopeType(ScopeType.SECTION)
                                .scopeId(playerScopeId)
                                .build()));

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.clubAdminClubIds()).containsExactly(clubAdminClubId);
    }

    @Test
    void platformAdminReflectsAccessServiceIsPlatformAdminTrue() {
        String subject = "77777777-7777-7777-7777-777777777777";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, null);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(true);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.platformAdmin()).isTrue();
    }

    @Test
    void platformAdminReflectsAccessServiceIsPlatformAdminFalse() {
        String subject = "88888888-8888-8888-8888-888888888888";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, null);
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwt);

        assertThat(result.platformAdmin()).isFalse();
    }

    // ---- docs/specs/119: register, suspended refusal, Decision 16 (under-18 binding) ----

    private Jwt jwtWithName(String subject, String email, boolean verified, String given, String family) {
        return Jwt.withTokenValue("token").header("alg", "none").issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60)).claim("sub", subject).claim("email", email)
                .claim("email_verified", verified).claim("given_name", given).claim("family_name", family).build();
    }

    @Test
    void registerCreatesASelfRegisteredActivePersonFromTheVerifiedTokenWithNoRoleOrLink() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000001";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("new.parent@example.com")).thenReturn(Optional.empty());
        when(personRepository.save(any(Person.class))).thenAnswer(i -> {
            Person p = i.getArgument(0);
            p.setId(UUID.randomUUID());
            return p;
        });

        MeAccessDto result = meService.register(authentication,
                jwtWithName(subject, "new.parent@example.com", true, "New", "Parent"));

        org.mockito.ArgumentCaptor<Person> saved = org.mockito.ArgumentCaptor.forClass(Person.class);
        verify(personRepository).save(saved.capture());
        assertThat(saved.getValue().getFirstName()).isEqualTo("New");
        assertThat(saved.getValue().getLastName()).isEqualTo("Parent");
        assertThat(saved.getValue().getEmail()).isEqualTo("new.parent@example.com");
        assertThat(saved.getValue().getKeycloakUserId()).isEqualTo(subject);
        assertThat(saved.getValue().getStatus()).isEqualTo(PersonStatus.ACTIVE);
        assertThat(saved.getValue().getOrigin()).isEqualTo(com.cricketlegend.domain.PersonOrigin.SELF_REGISTERED);
        assertThat(result.personId()).isNotNull();
        assertThat(result.clubAdminClubIds()).isEmpty();
        verify(roleAssignmentRepository, never()).save(any());
    }

    @Test
    void registerRefusesAnUnverifiedEmailAndWritesNothing() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000002";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> meService.register(authentication,
                        jwtWithName(subject, "x@example.com", false, "X", "Y")))
                .isInstanceOf(com.cricketlegend.exception.EmailNotVerifiedException.class);
        verify(personRepository, never()).save(any());
    }

    @Test
    void registerForAnExistingLoginCreatesNoSecondPerson() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000003";
        Person existing = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(existing));
        when(roleAssignmentRepository.findByPersonId(existing.getId())).thenReturn(List.of());

        MeAccessDto result = meService.register(authentication, jwtWithName(subject, "jane.doe@example.com", true, "J", "D"));

        assertThat(result.personId()).isEqualTo(existing.getId());
        verify(personRepository, never()).save(any());
    }

    @Test
    void registerWhereAnUnderEighteenPersonHoldsTheEmailIsA409NotAUniqueIndexFailure() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000099";
        Person child = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        child.setEmail("shared@example.com");
        child.setDateOfBirth(java.time.LocalDate.now().minusYears(12));
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("shared@example.com")).thenReturn(Optional.of(child));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> meService.register(authentication,
                        jwtWithName(subject, "shared@example.com", true, "Parent", "Of")))
                .isInstanceOf(com.cricketlegend.exception.ConflictException.class)
                .hasMessageContaining("Ask your club to correct the email");
        verify(personRepository, never()).save(any());
    }

    @Test
    void aSuspendedPersonIsRefusedOnActivateRegisterAndProfiles() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000004";
        Person suspended = person(UUID.randomUUID(), PersonStatus.SUSPENDED);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithName(subject, "jane.doe@example.com", true, "J", "D");
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(suspended));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> meService.activateAndResolveAccess(authentication, jwt))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> meService.register(authentication, jwt))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> meService.profiles(authentication, jwt))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
    }

    @Test
    void bridgeByEmailSkipsAPersonUnder18SoAParentsLoginIsNeverBoundToAPlayersRecord() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000005";
        String email = "parent.and.child@example.com";
        Person child = person(UUID.randomUUID(), PersonStatus.PENDING);
        child.setEmail(email);
        child.setDateOfBirth(java.time.LocalDate.now().minusYears(12));
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(child));

        MeAccessDto result = meService.activateAndResolveAccess(authentication, jwtWithEmail(subject, email));

        assertThat(result.personId()).isNull();
        assertThat(child.getKeycloakUserId()).isNull();
        assertThat(child.getStatus()).isEqualTo(PersonStatus.PENDING);
        verify(personRepository, never()).save(any());
    }

    @Test
    void bridgeByEmailStillBindsAnAdultAndAPersonWithNoDateOfBirth() {
        String email = "adult@example.com";
        for (java.time.LocalDate dob : new java.time.LocalDate[] {
            java.time.LocalDate.now().minusYears(18), java.time.LocalDate.of(1980, 1, 1), null}) {
            String subject = UUID.randomUUID().toString();
            Person adult = person(UUID.randomUUID(), PersonStatus.PENDING);
            adult.setEmail(email);
            adult.setDateOfBirth(dob);
            var authentication = new TestingAuthenticationToken(subject, null, List.of());
            when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
            when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
            when(personRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(adult));
            when(personRepository.save(adult)).thenReturn(adult);
            when(roleAssignmentRepository.findByPersonId(adult.getId())).thenReturn(List.of());

            MeAccessDto result = meService.activateAndResolveAccess(authentication, jwtWithEmail(subject, email));

            assertThat(result.personId()).as("dob " + dob).isEqualTo(adult.getId());
            assertThat(adult.getKeycloakUserId()).isEqualTo(subject);
        }
    }

    // docs/specs/164: MeAccessDto.teamManager says only whether a Team Manager card exists (no ids).

    private MeAccessDto resolveWithProfiles(java.util.List<com.cricketlegend.dto.ProfileDto> profiles) {
        String subject = "55555555-5555-5555-5555-555555555555";
        Person person = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        Jwt jwt = jwtWithEmail(subject, "jane.doe@example.com");
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(person));
        when(roleAssignmentRepository.findByPersonId(person.getId())).thenReturn(List.of());
        when(profileResolver.resolve(any(), any(), any())).thenReturn(profiles);
        return meService.activateAndResolveAccess(authentication, jwt);
    }

    @Test
    void aTeamManagerCardMakesTheAccessSayTeamManagerActive() {
        MeAccessDto result = resolveWithProfiles(List.of(new com.cricketlegend.dto.ProfileDto(
                com.cricketlegend.domain.ProfileKind.TEAM_MANAGER, "Team Manager", null, null, null, null, "/account/team-manager", 0)));

        assertThat(result.teamManager().active()).isTrue();
    }

    @Test
    void noTeamManagerCardMeansTheAccessSaysTeamManagerInactiveNotNull() {
        MeAccessDto result = resolveWithProfiles(List.of(new com.cricketlegend.dto.ProfileDto(
                com.cricketlegend.domain.ProfileKind.MANAGER, "Club manager", null, null, null, null, "/manage", 0)));

        assertThat(result.teamManager()).isNotNull();
        assertThat(result.teamManager().active()).isFalse();
    }

    @Test
    void theTeamManagerBlockCarriesNoIdsAtAll() {
        assertThat(com.cricketlegend.dto.MeTeamManagerDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("active");
    }

    // docs/specs/165: MeAccessDto.scorer says only whether a Match Scorer card exists (no ids).

    @Test
    void aScorerCardMakesTheAccessSayScorerActiveAndNotTeamManager() {
        MeAccessDto result = resolveWithProfiles(List.of(new com.cricketlegend.dto.ProfileDto(
                com.cricketlegend.domain.ProfileKind.SCORER, "Match Scorer", null, null, null, null, "/account/scorer", 0)));

        assertThat(result.scorer().active()).isTrue();
        assertThat(result.teamManager().active()).isFalse();
    }

    @Test
    void noScorerCardMeansTheAccessSaysScorerInactiveNotNull() {
        MeAccessDto result = resolveWithProfiles(List.of(new com.cricketlegend.dto.ProfileDto(
                com.cricketlegend.domain.ProfileKind.TEAM_MANAGER, "Team Manager", null, null, null, null, "/account/team-manager", 0)));

        assertThat(result.scorer()).isNotNull();
        assertThat(result.scorer().active()).isFalse();
        assertThat(result.teamManager().active()).isTrue();
    }

    @Test
    void theScorerBlockCarriesNoIdsAtAll() {
        assertThat(com.cricketlegend.dto.MeScorerDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("active");
    }

    @Test
    void registerAndActivateBothTakeTheSignInLockForTheLoginIdBeforeLookingForThePerson() {
        String subject = "aaaaaaaa-0000-0000-0000-000000000099";
        Person existing = person(UUID.randomUUID(), PersonStatus.ACTIVE);
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.of(existing));
        when(roleAssignmentRepository.findByPersonId(existing.getId())).thenReturn(List.of());

        meService.register(authentication, jwtWithName(subject, "jane.doe@example.com", true, "J", "D"));
        meService.activateAndResolveAccess(authentication, jwtWithEmail(subject, "jane.doe@example.com"));

        var order = org.mockito.Mockito.inOrder(signInLock, personRepository);
        order.verify(signInLock).acquire(subject);
        order.verify(personRepository).findByKeycloakUserId(subject);
        order.verify(signInLock).acquire(subject);
        order.verify(personRepository).findByKeycloakUserId(subject);
    }

    // docs/specs/170: the one-off welcome email at first attach.

    private com.cricketlegend.domain.Person welcomeBridgeCandidate(String subject, String email) {
        Person existing = person(UUID.randomUUID(), PersonStatus.PENDING);
        existing.setEmail(email);
        when(accessService.isPlatformAdmin(any())).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(existing));
        when(personRepository.save(existing)).thenReturn(existing);
        return existing;
    }

    private MeServiceImpl disabledWelcomeService() {
        return new MeServiceImpl(personRepository, roleAssignmentRepository, accessService, profileResolver, signInLock,
                welcomeEmailService, false);
    }

    private void stubRegisterSave() {
        when(personRepository.save(any(Person.class))).thenAnswer(i -> {
            Person p = i.getArgument(0);
            p.setId(UUID.randomUUID());
            return p;
        });
    }

    @Test
    void aFirstRegisterOfANewPersonSetsWelcomeSentAtAndSendsOnce() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000001";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("w@example.com")).thenReturn(Optional.empty());
        stubRegisterSave();

        meService.register(authentication, jwtWithName(subject, "w@example.com", true, "Wen", "Welcome"));

        org.mockito.ArgumentCaptor<Person> saved = org.mockito.ArgumentCaptor.forClass(Person.class);
        verify(personRepository).save(saved.capture());
        assertThat(saved.getValue().getWelcomeSentAt()).isNotNull();
        verify(welcomeEmailService, org.mockito.Mockito.times(1)).sendAfterCommit(saved.getValue().getId());
    }

    @Test
    void bridgingAnExistingPersonByEmailSetsWelcomeSentAtAndSendsOnce() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000002";
        Person existing = welcomeBridgeCandidate(subject, "bridge@example.com");
        when(roleAssignmentRepository.findByPersonId(existing.getId())).thenReturn(List.of());

        meService.activateAndResolveAccess(new TestingAuthenticationToken(subject, null, List.of()),
                jwtWithEmail(subject, "bridge@example.com"));

        assertThat(existing.getWelcomeSentAt()).isNotNull();
        verify(welcomeEmailService, org.mockito.Mockito.times(1)).sendAfterCommit(existing.getId());
    }

    @Test
    void aPersonWhoseWelcomeSentAtIsAlreadySetIsSentNothing() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000003";
        Person existing = welcomeBridgeCandidate(subject, "again@example.com");
        Instant before = Instant.parse("2026-01-01T00:00:00Z");
        existing.setWelcomeSentAt(before);
        when(roleAssignmentRepository.findByPersonId(existing.getId())).thenReturn(List.of());

        meService.activateAndResolveAccess(new TestingAuthenticationToken(subject, null, List.of()),
                jwtWithEmail(subject, "again@example.com"));

        assertThat(existing.getWelcomeSentAt()).isEqualTo(before);
        verify(welcomeEmailService, never()).sendAfterCommit(any());
    }

    @Test
    void whenTheWelcomeIsDisabledNothingIsSetAndNothingIsSent() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000004";
        Person existing = welcomeBridgeCandidate(subject, "off@example.com");
        when(roleAssignmentRepository.findByPersonId(existing.getId())).thenReturn(List.of());
        var authentication = new TestingAuthenticationToken(subject, null, List.of());

        disabledWelcomeService().activateAndResolveAccess(authentication, jwtWithEmail(subject, "off@example.com"));

        assertThat(existing.getWelcomeSentAt()).isNull();
        verify(welcomeEmailService, never()).sendAfterCommit(any());
    }

    @Test
    void whenTheWelcomeIsDisabledARegisterSetsNothingAndSendsNothing() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000005";
        var authentication = new TestingAuthenticationToken(subject, null, List.of());
        when(accessService.isPlatformAdmin(authentication)).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("off2@example.com")).thenReturn(Optional.empty());
        stubRegisterSave();

        disabledWelcomeService().register(authentication, jwtWithName(subject, "off2@example.com", true, "Off", "Two"));

        org.mockito.ArgumentCaptor<Person> saved = org.mockito.ArgumentCaptor.forClass(Person.class);
        verify(personRepository).save(saved.capture());
        assertThat(saved.getValue().getWelcomeSentAt()).isNull();
        verify(welcomeEmailService, never()).sendAfterCommit(any());
    }

    @Test
    void theUnderEighteenSkipSendsNoWelcome() {
        String subject = "bbbbbbbb-0000-0000-0000-000000000006";
        Person child = person(UUID.randomUUID(), PersonStatus.PENDING);
        child.setEmail("kid@example.com");
        child.setDateOfBirth(java.time.LocalDate.now().minusYears(12));
        when(accessService.isPlatformAdmin(any())).thenReturn(false);
        when(personRepository.findByKeycloakUserId(subject)).thenReturn(Optional.empty());
        when(personRepository.findByEmailIgnoreCase("kid@example.com")).thenReturn(Optional.of(child));

        meService.activateAndResolveAccess(new TestingAuthenticationToken(subject, null, List.of()),
                jwtWithEmail(subject, "kid@example.com"));

        assertThat(child.getWelcomeSentAt()).isNull();
        verify(welcomeEmailService, never()).sendAfterCommit(any());
    }
}
