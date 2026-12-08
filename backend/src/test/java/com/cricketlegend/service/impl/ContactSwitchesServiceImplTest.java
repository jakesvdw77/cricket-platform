package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.LinkSwitchesDto;
import com.cricketlegend.dto.UpdateSwitchesRequest;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MyPlayerAccess;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/**
 * docs/specs/171 Test Plan, unit tier: setting switches and Remove Access. Refused (403) for anyone but the main contact or the
 * adult player; 404 for a link that is not this player's at this club; 409 for the main contact, a follower, and (remove) the
 * caller's own link.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ContactSwitchesServiceImplTest {

    @Mock private MyPlayerAccess myPlayerAccess;
    @Mock private PersonLinkRepository personLinkRepository;

    private ContactSwitchesServiceImpl service;
    private final TestingAuthenticationToken auth = new TestingAuthenticationToken("sub-me", null);
    private final UUID clubId = UUID.randomUUID();
    private Person me;
    private Person child;
    private PlayerProfile profile;

    @BeforeEach
    void setUp() {
        service = new ContactSwitchesServiceImpl(myPlayerAccess, personLinkRepository);
        me = Person.builder().id(UUID.randomUUID()).firstName("Me").build();
        child = Person.builder().id(UUID.randomUUID()).firstName("Sam").dateOfBirth(LocalDate.now().minusYears(12)).build();
        profile = PlayerProfile.builder().id(UUID.randomUUID()).personId(child.getId()).clubId(clubId).active(true).build();
        when(personLinkRepository.save(any(PersonLink.class))).thenAnswer(i -> i.getArgument(0));
    }

    private HeldPlayer heldAs(boolean main) {
        PersonLink mine = PersonLink.builder().id(UUID.randomUUID()).accountPersonId(me.getId()).subjectPersonId(child.getId())
                .clubId(clubId).status(PersonLinkStatus.ACTIVE).main(main).build();
        HeldPlayer held = new HeldPlayer(mine.getId().toString(), me, child, profile, mine);
        when(myPlayerAccess.resolve(auth, held.key())).thenReturn(held);
        return held;
    }

    private PersonLink other(PersonLinkLevel level, PersonLinkStatus status) {
        PersonLink link = PersonLink.builder().id(UUID.randomUUID()).accountPersonId(UUID.randomUUID()).subjectPersonId(child.getId())
                .clubId(clubId).status(status).level(level).build();
        when(personLinkRepository.findById(link.getId())).thenReturn(Optional.of(link));
        return link;
    }

    private static final UpdateSwitchesRequest MIXED = new UpdateSwitchesRequest(true, false, true, false, true);

    // ---- switches ----

    @Test
    void theMainContactReplacesAllFiveSwitchesAndGetsThemBack() {
        HeldPlayer held = heldAs(true);
        PersonLink link = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);

        LinkSwitchesDto result = service.update(auth, held.key(), link.getId(), MIXED);

        assertThat(result).isEqualTo(new LinkSwitchesDto(true, false, true, false, true));
        assertThat(link.isCanStatsResults()).isTrue();
        assertThat(link.isCanSchedule()).isFalse();
        assertThat(link.isCanAvailability()).isTrue();
        assertThat(link.isCanUpdates()).isFalse();
        assertThat(link.isCanEditProfile()).isTrue();
        verify(personLinkRepository).save(link);
    }

    @Test
    void thePlayersOwnLoginAndAWaitingInvitationCanHaveSwitchesSet() {
        HeldPlayer held = heldAs(true);
        PersonLink login = other(PersonLinkLevel.PLAYER, PersonLinkStatus.ACTIVE);
        PersonLink waiting = other(PersonLinkLevel.PLAYER, PersonLinkStatus.INVITED);

        service.update(auth, held.key(), login.getId(), MIXED);
        service.update(auth, held.key(), waiting.getId(), MIXED);

        assertThat(login.isCanSchedule()).isFalse();
        assertThat(waiting.isCanSchedule()).isFalse();
    }

    @Test
    void aSecondContactCannotSetSwitchesAndNothingIsSaved() {
        HeldPlayer held = heldAs(false);
        PersonLink link = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);

        assertThatThrownBy(() -> service.update(auth, held.key(), link.getId(), MIXED)).isInstanceOf(AccessDeniedException.class);
        verify(personLinkRepository, never()).save(any());
        assertThat(link.isCanSchedule()).isTrue();
    }

    @Test
    void aPlayersOwnLoginCannotSetSwitchesEvenForAnAdult() {
        Person adult = Person.builder().id(UUID.randomUUID()).dateOfBirth(LocalDate.of(1990, 1, 1)).build();
        PersonLink mine = PersonLink.builder().id(UUID.randomUUID()).accountPersonId(me.getId()).subjectPersonId(adult.getId())
                .clubId(clubId).status(PersonLinkStatus.ACTIVE).level(PersonLinkLevel.PLAYER).build();
        HeldPlayer held = new HeldPlayer(mine.getId().toString(), me, adult, profile, mine);
        when(myPlayerAccess.resolve(auth, held.key())).thenReturn(held);

        assertThatThrownBy(() -> service.update(auth, held.key(), UUID.randomUUID(), MIXED)).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void anUnknownLinkAnotherPlayersLinkAnotherClubsLinkAndAnEndedLinkAreAllNotFound() {
        HeldPlayer held = heldAs(true);
        PersonLink otherPlayer = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        otherPlayer.setSubjectPersonId(UUID.randomUUID());
        PersonLink otherClub = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        otherClub.setClubId(UUID.randomUUID());
        PersonLink ended = other(PersonLinkLevel.CONTACT, PersonLinkStatus.REVOKED);

        for (UUID id : new UUID[] {UUID.randomUUID(), otherPlayer.getId(), otherClub.getId(), ended.getId()}) {
            assertThatThrownBy(() -> service.update(auth, held.key(), id, MIXED)).isInstanceOf(NotFoundException.class);
        }
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void theMainContactAndAPendingHandOverAreNeverLimitedBySwitches() {
        HeldPlayer held = heldAs(true);
        PersonLink main = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        main.setMain(true);
        PersonLink handOver = other(PersonLinkLevel.CONTACT, PersonLinkStatus.INVITED);
        handOver.setMakeMain(true);

        assertThatThrownBy(() -> service.update(auth, held.key(), main.getId(), MIXED)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.update(auth, held.key(), handOver.getId(), MIXED)).isInstanceOf(ConflictException.class);
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void aFollowerHasNoSwitches() {
        HeldPlayer held = heldAs(true);
        PersonLink follower = other(PersonLinkLevel.FOLLOWER, PersonLinkStatus.ACTIVE);
        follower.setClubId(clubId); // a follower row normally has no club; the club check alone must not let one through as editable

        assertThatThrownBy(() -> service.update(auth, held.key(), follower.getId(), MIXED)).isInstanceOf(ConflictException.class);
        verify(personLinkRepository, never()).save(any());
    }

    // ---- remove ----

    @Test
    void theMainContactRemovesAnotherContactAtOnceAndTheRevokeFieldsAreSet() {
        HeldPlayer held = heldAs(true);
        PersonLink link = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);

        service.remove(auth, held.key(), link.getId());

        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.REVOKED);
        assertThat(link.getRevokedAt()).isNotNull();
        assertThat(link.getRevokedByPersonId()).isEqualTo(me.getId());
        verify(personLinkRepository).save(link);
    }

    @Test
    void theMainContactRemovesThePlayersOwnLogin() {
        HeldPlayer held = heldAs(true);
        PersonLink login = other(PersonLinkLevel.PLAYER, PersonLinkStatus.ACTIVE);

        service.remove(auth, held.key(), login.getId());

        assertThat(login.getStatus()).isEqualTo(PersonLinkStatus.REVOKED);
    }

    @Test
    void aSecondContactCannotRemoveAnyone() {
        HeldPlayer held = heldAs(false);
        PersonLink link = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);

        assertThatThrownBy(() -> service.remove(auth, held.key(), link.getId())).isInstanceOf(AccessDeniedException.class);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void removeIsNotFoundForUnknownOtherPlayerOtherClubAndNotActiveLinks() {
        HeldPlayer held = heldAs(true);
        PersonLink otherPlayer = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        otherPlayer.setSubjectPersonId(UUID.randomUUID());
        PersonLink otherClub = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        otherClub.setClubId(UUID.randomUUID());
        PersonLink waiting = other(PersonLinkLevel.CONTACT, PersonLinkStatus.INVITED);
        PersonLink ended = other(PersonLinkLevel.CONTACT, PersonLinkStatus.REVOKED);

        for (UUID id : new UUID[] {UUID.randomUUID(), otherPlayer.getId(), otherClub.getId(), waiting.getId(), ended.getId()}) {
            assertThatThrownBy(() -> service.remove(auth, held.key(), id)).isInstanceOf(NotFoundException.class);
        }
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void aFollowerIsNotRemovedHereAndTheMainContactAndOwnLinkAreConflicts() {
        HeldPlayer held = heldAs(true);
        PersonLink follower = other(PersonLinkLevel.FOLLOWER, PersonLinkStatus.ACTIVE);
        PersonLink main = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        main.setMain(true);
        PersonLink own = other(PersonLinkLevel.CONTACT, PersonLinkStatus.ACTIVE);
        own.setAccountPersonId(me.getId());

        assertThatThrownBy(() -> service.remove(auth, held.key(), follower.getId())).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.remove(auth, held.key(), main.getId())).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.remove(auth, held.key(), own.getId())).isInstanceOf(ConflictException.class);
        assertThat(follower.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        assertThat(own.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        verify(personLinkRepository, never()).save(any());
    }
}
