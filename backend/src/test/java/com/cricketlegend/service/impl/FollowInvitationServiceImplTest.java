package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.FollowInviteCreatedDto;
import com.cricketlegend.dto.FollowInvitePreviewDto;
import com.cricketlegend.dto.FollowInviteRequest;
import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.EmailNotVerifiedException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.service.AgentInvitationEmailService;
import com.cricketlegend.service.support.FollowInviteTokens;
import com.cricketlegend.service.support.FollowedClubs;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.LinkAttemptLimiter;
import com.cricketlegend.service.support.LinkInvitations;
import com.cricketlegend.service.support.MyPlayerAccess;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * docs/specs/171 Test Plan, unit tier: the follow invitation, by email and by single-use share link. The real {@link
 * LinkInvitations} is used (over mocked repositories) so the real rules (own record 400, already connected 409, hash stored and
 * never the token) are the ones tested.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class FollowInvitationServiceImplTest {

    private static final String SUB = "sub-me";
    private static final String EMAIL = "me@example.com";
    private static final String BASE = "https://cricketlegend.co.za/";

    @Mock private MyPlayerAccess myPlayerAccess;
    @Mock private PersonRepository personRepository;
    @Mock private PersonLinkRepository personLinkRepository;
    @Mock private PlayerProfileRepository playerProfileRepository;
    @Mock private ClubRepository clubRepository;
    @Mock private LinkAttemptLimiter limiter;
    @Mock private AgentInvitationEmailService emailService;

    private FollowInvitationServiceImpl service;
    private final TestingAuthenticationToken auth = new TestingAuthenticationToken(SUB, null);
    private final UUID clubId = UUID.randomUUID();
    private Person me;
    private Person child;
    private PlayerProfile profile;

    @BeforeEach
    void setUp() {
        LinkInvitations real = new LinkInvitations(personLinkRepository, personRepository);
        service = new FollowInvitationServiceImpl(myPlayerAccess, personRepository, personLinkRepository,
                new FollowedClubs(playerProfileRepository, clubRepository), real, limiter, emailService, BASE);
        me = Person.builder().id(UUID.randomUUID()).firstName("Me").lastName("Mine").email(EMAIL).status(PersonStatus.ACTIVE).build();
        child = Person.builder().id(UUID.randomUUID()).firstName("Sam").lastName("Smith").dateOfBirth(LocalDate.now().minusYears(12)).build();
        profile = PlayerProfile.builder().id(UUID.randomUUID()).personId(child.getId()).clubId(clubId).active(true).build();
        when(personRepository.findByKeycloakUserId(SUB)).thenReturn(Optional.of(me));
        when(personRepository.findById(child.getId())).thenReturn(Optional.of(child));
        when(personRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(personLinkRepository.save(any(PersonLink.class))).thenAnswer(i -> {
            PersonLink l = i.getArgument(0);
            if (l.getId() == null) {
                l.setId(UUID.randomUUID());
            }
            return l;
        });
        when(personLinkRepository.saveAndFlush(any(PersonLink.class))).thenAnswer(i -> i.getArgument(0));
        when(personLinkRepository.findBySubjectPersonIdAndLevelAndStatusInOrderByCreatedAt(any(), any(), any())).thenReturn(List.of());
        when(personLinkRepository.findByAccountPersonIdAndSubjectPersonIdAndStatusIn(any(), any(), any())).thenReturn(List.of());
        when(playerProfileRepository.findByPersonIdIn(any())).thenReturn(List.of(profile));
        when(clubRepository.findAllById(any())).thenReturn(List.of(Club.builder().id(clubId).name("Riverside CC").build()));
    }

    private Jwt jwt(boolean verified) {
        return Jwt.withTokenValue("t").header("alg", "none").subject(SUB).issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60)).claim("email", EMAIL).claim("email_verified", verified).build();
    }

    private HeldPlayer held(boolean main) {
        PersonLink mine = PersonLink.builder().id(UUID.randomUUID()).accountPersonId(me.getId()).subjectPersonId(child.getId())
                .clubId(clubId).status(PersonLinkStatus.ACTIVE).main(main).build();
        HeldPlayer held = new HeldPlayer(mine.getId().toString(), me, child, profile, mine);
        when(myPlayerAccess.resolve(auth, held.key())).thenReturn(held);
        return held;
    }

    /** A share-link invitation whose raw token is returned; the repository finds it by that token's hash. */
    private PersonLink shareLink(String token, PersonLinkStatus status, Instant expiresAt, PersonLinkLevel level) {
        PersonLink link = PersonLink.builder().id(UUID.randomUUID()).subjectPersonId(child.getId()).level(level).status(status)
                .expiresAt(expiresAt).inviteTokenHash(FollowInviteTokens.hash(token)).build();
        when(personLinkRepository.findByInviteTokenHash(FollowInviteTokens.hash(token))).thenReturn(Optional.of(link));
        when(personLinkRepository.findByInviteTokenHashForUpdate(FollowInviteTokens.hash(token))).thenReturn(Optional.of(link));
        return link;
    }

    private PersonLink openShareLink(String token) {
        return shareLink(token, PersonLinkStatus.INVITED, Instant.now().plus(5, ChronoUnit.DAYS), PersonLinkLevel.FOLLOWER);
    }

    // ---- invite ----

    @Test
    void aShareLinkInvitationReturnsTheTokenOnceStoresOnlyItsHashAndSendsNoEmail() {
        HeldPlayer held = held(true);

        FollowInviteCreatedDto made = service.invite(auth, jwt(true), held.key(), new FollowInviteRequest(null));

        assertThat(made.token()).matches("[A-Za-z0-9_-]{43}");
        assertThat(made.shareUrl()).isEqualTo("https://cricketlegend.co.za/follow/" + made.token());
        assertThat(made.maskedEmail()).isNull();
        ArgumentCaptor<PersonLink> saved = ArgumentCaptor.forClass(PersonLink.class);
        verify(personLinkRepository).save(saved.capture());
        PersonLink link = saved.getValue();
        assertThat(link.getInviteTokenHash()).isEqualTo(FollowInviteTokens.hash(made.token())).isNotEqualTo(made.token());
        assertThat(link.getInvitedEmail()).isNull();
        assertThat(link.getLevel()).isEqualTo(PersonLinkLevel.FOLLOWER);
        assertThat(link.getClubId()).isNull();
        assertThat(link.isMain() || link.isMakeMain()).isFalse();
        assertThat(link.isCanStatsResults()).isTrue();
        assertThat(link.isCanSchedule() || link.isCanAvailability() || link.isCanUpdates() || link.isCanEditProfile()).isFalse();
        assertThat(link.getExpiresAt()).isAfter(Instant.now().plus(13, ChronoUnit.DAYS));
        verify(limiter).countInvite(me.getId());
        verifyNoInteractions(emailService);
    }

    @Test
    void anEmailInvitationReturnsOnlyAMaskedAddressAndNoTokenAndSendsTheEmailAfterCommit() {
        HeldPlayer held = held(true);

        FollowInviteCreatedDto made = service.invite(auth, jwt(true), held.key(), new FollowInviteRequest("Fan@Example.com"));

        assertThat(made.token()).isNull();
        assertThat(made.shareUrl()).isNull();
        assertThat(made.maskedEmail()).isNotBlank().doesNotContain("Fan@Example.com").doesNotContain("fan@example.com");
        ArgumentCaptor<PersonLink> saved = ArgumentCaptor.forClass(PersonLink.class);
        verify(personLinkRepository).save(saved.capture());
        assertThat(saved.getValue().getInvitedEmail()).isEqualTo("fan@example.com");
        assertThat(saved.getValue().getInviteTokenHash()).isNull();
        verify(emailService).sendAfterCommit(made.linkId());
    }

    @Test
    void onlyTheMainContactOrTheAdultPlayerMayInviteAFollower() {
        HeldPlayer second = held(false);

        assertThatThrownBy(() -> service.invite(auth, jwt(true), second.key(), new FollowInviteRequest(null)))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(limiter, emailService);
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void anUnverifiedEmailCannotInvite() {
        HeldPlayer held = held(true);

        assertThatThrownBy(() -> service.invite(auth, jwt(false), held.key(), new FollowInviteRequest(null)))
                .isInstanceOf(EmailNotVerifiedException.class);
    }

    @Test
    void invitingYourOwnAddressIs400AndAnAlreadyConnectedPersonIs409AndAnAlreadyInvitedEmailIs409() {
        HeldPlayer held = held(true);
        assertThatThrownBy(() -> service.invite(auth, jwt(true), held.key(), new FollowInviteRequest("ME@example.com")))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.invite(auth, jwt(true), held.key(), new FollowInviteRequest("not-an-address")))
                .isInstanceOf(ValidationException.class);

        Person fan = Person.builder().id(UUID.randomUUID()).email("fan@example.com").build();
        when(personRepository.findByEmailIgnoreCase("fan@example.com")).thenReturn(Optional.of(fan));
        when(personLinkRepository.findByAccountPersonIdAndSubjectPersonIdAndStatusIn(any(), any(), any()))
                .thenReturn(List.of(PersonLink.builder().id(UUID.randomUUID()).build()));
        assertThatThrownBy(() -> service.invite(auth, jwt(true), held.key(), new FollowInviteRequest("fan@example.com")))
                .isInstanceOf(ConflictException.class);

        when(personRepository.findByEmailIgnoreCase("new@example.com")).thenReturn(Optional.empty());
        when(personLinkRepository.findBySubjectPersonIdAndLevelAndStatusInOrderByCreatedAt(any(), any(), any()))
                .thenReturn(List.of(PersonLink.builder().invitedEmail("new@example.com").expiresAt(Instant.now().plus(1, ChronoUnit.DAYS)).build()));
        assertThatThrownBy(() -> service.invite(auth, jwt(true), held.key(), new FollowInviteRequest("New@example.com")))
                .isInstanceOf(ConflictException.class);
        verifyNoInteractions(emailService);
    }

    // ---- preview ----

    @Test
    void thePreviewShowsOnlyTheFirstNameAndTheClubNames() {
        openShareLink("tok-1");

        FollowInvitePreviewDto preview = service.preview(auth, "tok-1");

        assertThat(preview.firstName()).isEqualTo("Sam");
        assertThat(preview.clubNames()).containsExactly("Riverside CC");
    }

    @Test
    void aPreviewDoesNotUseUpOrChangeTheInvitation() {
        PersonLink link = openShareLink("tok-1");

        service.preview(auth, "tok-1");
        service.preview(auth, "tok-1");

        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.getInviteTokenHash()).isNotNull();
        verify(personLinkRepository, never()).save(any());
    }

    // ---- one identical 404 ----

    @Test
    void unknownUsedExpiredCancelledDeclinedAndNonFollowerTokensAllGiveTheSameNotFound() {
        // unknown: the repository finds nothing
        when(personLinkRepository.findByInviteTokenHash(FollowInviteTokens.hash("unknown"))).thenReturn(Optional.empty());
        when(personLinkRepository.findByInviteTokenHashForUpdate(FollowInviteTokens.hash("unknown"))).thenReturn(Optional.empty());
        shareLink("used", PersonLinkStatus.ACTIVE, Instant.now().plus(1, ChronoUnit.DAYS), PersonLinkLevel.FOLLOWER);
        shareLink("expired", PersonLinkStatus.INVITED, Instant.now().minusSeconds(5), PersonLinkLevel.FOLLOWER);
        shareLink("cancelled", PersonLinkStatus.REVOKED, Instant.now().plus(1, ChronoUnit.DAYS), PersonLinkLevel.FOLLOWER);
        shareLink("declined", PersonLinkStatus.DECLINED, Instant.now().plus(1, ChronoUnit.DAYS), PersonLinkLevel.FOLLOWER);
        shareLink("contact", PersonLinkStatus.INVITED, Instant.now().plus(1, ChronoUnit.DAYS), PersonLinkLevel.CONTACT);

        for (String token : List.of("unknown", "used", "expired", "cancelled", "declined", "contact")) {
            assertThatThrownBy(() -> service.preview(auth, token)).as("preview " + token)
                    .isInstanceOf(NotFoundException.class).hasMessage("Not found");
            assertThatThrownBy(() -> service.accept(auth, jwt(true), token)).as("accept " + token)
                    .isInstanceOf(NotFoundException.class).hasMessage("Not found");
            assertThatThrownBy(() -> service.decline(auth, jwt(true), token)).as("decline " + token)
                    .isInstanceOf(NotFoundException.class).hasMessage("Not found");
        }
        verify(personLinkRepository, never()).saveAndFlush(any());
        verify(personLinkRepository, never()).save(any());
    }

    // ---- accept ----

    @Test
    void acceptingMakesTheCallerAnActiveFollowerClearsTheHashAndReturnsTheNameAndClubs() {
        PersonLink link = openShareLink("tok-1");

        FollowingPlayerDto followed = service.accept(auth, jwt(true), "tok-1");

        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        assertThat(link.getAccountPersonId()).isEqualTo(me.getId());
        assertThat(link.getInviteTokenHash()).as("single use: the hash is cleared").isNull();
        assertThat(link.isMain()).isFalse();
        assertThat(link.getDecidedAt()).isNotNull();
        assertThat(followed.linkId()).isEqualTo(link.getId());
        assertThat(followed.firstName()).isEqualTo("Sam");
        assertThat(followed.clubs()).extracting(c -> c.name()).containsExactly("Riverside CC");
    }

    @Test
    void anUnverifiedEmailCannotAcceptOrDecline() {
        openShareLink("tok-1");

        assertThatThrownBy(() -> service.accept(auth, jwt(false), "tok-1")).isInstanceOf(EmailNotVerifiedException.class);
        assertThatThrownBy(() -> service.decline(auth, jwt(false), "tok-1")).isInstanceOf(EmailNotVerifiedException.class);
    }

    @Test
    void thePlayersOwnRecordCannotFollowThemselves() {
        PersonLink link = openShareLink("tok-1");
        link.setSubjectPersonId(me.getId());
        when(personRepository.findById(me.getId())).thenReturn(Optional.of(me));

        assertThatThrownBy(() -> service.accept(auth, jwt(true), "tok-1")).isInstanceOf(ValidationException.class);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.getInviteTokenHash()).isNotNull();
    }

    @Test
    void anAlreadyConnectedAccountCannotAcceptAndTheInvitationStaysOpen() {
        PersonLink link = openShareLink("tok-1");
        when(personLinkRepository.findByAccountPersonIdAndSubjectPersonIdAndStatusIn(any(), any(), any()))
                .thenReturn(List.of(PersonLink.builder().id(UUID.randomUUID()).build()));

        assertThatThrownBy(() -> service.accept(auth, jwt(true), "tok-1")).isInstanceOf(ConflictException.class);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
    }

    @Test
    void aSuspendedCallerCannotAccept() {
        openShareLink("tok-1");
        me.setStatus(PersonStatus.SUSPENDED);

        assertThatThrownBy(() -> service.accept(auth, jwt(true), "tok-1")).isInstanceOf(AccessDeniedException.class);
    }

    // ---- decline ----

    @Test
    void decliningRecordsTheDecliningAccountClearsTheHashAndLinksNobody() {
        PersonLink link = openShareLink("tok-1");

        service.decline(auth, jwt(true), "tok-1");

        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.DECLINED);
        assertThat(link.getAccountPersonId()).isEqualTo(me.getId());
        assertThat(link.getInviteTokenHash()).isNull();
        assertThat(link.getDecidedAt()).isNotNull();
        verify(personLinkRepository).save(link);
    }

    @Test
    void aDeclinedTokenCannotBeAcceptedAfterwards() {
        PersonLink link = openShareLink("tok-1");
        service.decline(auth, jwt(true), "tok-1");
        // the hash is gone, so the lookup by the old token finds nothing any more
        when(personLinkRepository.findByInviteTokenHash(FollowInviteTokens.hash("tok-1"))).thenReturn(Optional.empty());
        when(personLinkRepository.findByInviteTokenHashForUpdate(FollowInviteTokens.hash("tok-1"))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.accept(auth, jwt(true), "tok-1")).isInstanceOf(NotFoundException.class);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.DECLINED);
    }

    @Test
    void thePlayersOwnAccountCannotDeclineTheirOwnLinkAndItStaysOpen() {
        PersonLink link = openShareLink("tok-1");
        link.setSubjectPersonId(me.getId());

        assertThatThrownBy(() -> service.decline(auth, jwt(true), "tok-1"))
                .isInstanceOf(ValidationException.class).hasMessage("A player cannot follow themselves.");
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.getInviteTokenHash()).isNotNull();
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void acceptAndDeclineTakeTheRowLockAndAPreviewDoesNot() {
        openShareLink("tok-1");
        service.preview(auth, "tok-1");
        verify(personLinkRepository, never()).findByInviteTokenHashForUpdate(any());

        service.accept(auth, jwt(true), "tok-1");
        verify(personLinkRepository).findByInviteTokenHashForUpdate(FollowInviteTokens.hash("tok-1"));
    }

    @Test
    void aSecondAcceptOfTheSameLinkAfterTheFirstCommittedIsTheIdenticalNotFound() {
        PersonLink link = openShareLink("tok-1");
        service.accept(auth, jwt(true), "tok-1");
        // the second caller waited on the lock, then reads the committed row: used, hash cleared, no longer INVITED
        assertThat(link.getInviteTokenHash()).isNull();
        when(personLinkRepository.findByInviteTokenHashForUpdate(FollowInviteTokens.hash("tok-1"))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.accept(auth, jwt(true), "tok-1"))
                .isInstanceOf(NotFoundException.class).hasMessage("Not found");
        assertThatThrownBy(() -> service.decline(auth, jwt(true), "tok-1")).isInstanceOf(NotFoundException.class);
        verify(personLinkRepository, times(1)).saveAndFlush(any());
    }
}
