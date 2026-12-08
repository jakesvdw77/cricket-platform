package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.LinkGrantedVia;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

/** docs/specs/119 slice 4: the one place an INVITED link is created, for agents and for the club. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class LinkInvitationsTest {

    @Mock private PersonLinkRepository personLinkRepository;
    @Mock private PersonRepository personRepository;

    private LinkInvitations invitations;
    private final UUID subject = UUID.randomUUID();
    private final UUID club = UUID.randomUUID();
    private final UUID sender = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        invitations = new LinkInvitations(personLinkRepository, personRepository);
        when(personRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(personLinkRepository.findOpenInvitationsBySubjectAndClub(any(), any(), any())).thenReturn(List.of());
        when(personLinkRepository.save(any(PersonLink.class))).thenAnswer(i -> i.getArgument(0));
    }

    private PersonLink create(String email, String senderEmail) {
        return invitations.create(subject, club, email, true, LinkGrantedVia.AGENT_INVITE, sender, senderEmail);
    }

    @Test
    void createsAnInvitedLinkWithALowerCasedEmailAndFourteenDaysOfValidity() {
        PersonLink link = create("  New.Agent@Example.COM ", "me@example.com");

        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.getInvitedEmail()).isEqualTo("new.agent@example.com");
        assertThat(link.getAccountPersonId()).isNull();
        assertThat(link.isMain()).isFalse();
        assertThat(link.isMakeMain()).isTrue();
        assertThat(link.getGrantedByPersonId()).isEqualTo(sender);
        assertThat(link.getGrantedVia()).isEqualTo(LinkGrantedVia.AGENT_INVITE);
        assertThat(link.getExpiresAt()).isBetween(
                Instant.now().plus(LinkInvitations.VALIDITY).minusSeconds(60), Instant.now().plus(LinkInvitations.VALIDITY).plusSeconds(60));
    }

    @Test
    void aMalformedAddressIsRefused() {
        for (String bad : new String[] {null, "", "  ", "no-at", "a@b", "a b@c.d"}) {
            assertThatThrownBy(() -> create(bad, null)).as(String.valueOf(bad)).isInstanceOf(ValidationException.class);
        }
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void theSendersOwnAddressIsRefusedIgnoringCase() {
        assertThatThrownBy(() -> create("ME@example.com", "me@Example.com")).isInstanceOf(ValidationException.class);
    }

    @Test
    void thePlayersOwnAccountCannotBeTheirAgent() {
        when(personRepository.findByEmailIgnoreCase("kid@example.com"))
                .thenReturn(Optional.of(Person.builder().id(subject).build()));

        assertThatThrownBy(() -> create("kid@example.com", null)).isInstanceOf(ValidationException.class);
    }

    @Test
    void anAccountThatAlreadyHoldsAnOpenLinkIsAConflict() {
        Person existing = Person.builder().id(UUID.randomUUID()).build();
        when(personRepository.findByEmailIgnoreCase("agent@example.com")).thenReturn(Optional.of(existing));
        when(personLinkRepository.findFirstByAccountPersonIdAndSubjectPersonIdAndClubIdAndStatusIn(
                        any(), any(), any(), any()))
                .thenReturn(Optional.of(PersonLink.builder().build()));

        assertThatThrownBy(() -> create("agent@example.com", null)).isInstanceOf(ConflictException.class);
    }

    @Test
    void aSecondOpenInvitationForTheSameEmailIsAConflict() {
        when(personLinkRepository.findOpenInvitationsBySubjectAndClub(any(), any(), any()))
                .thenReturn(List.of(PersonLink.builder().invitedEmail("Agent@Example.com").build()));

        assertThatThrownBy(() -> create("agent@example.com", null)).isInstanceOf(ConflictException.class);
        verify(personLinkRepository, never()).save(any());
    }

    // ---- docs/specs/171: levels, presets and followers ----

    private PersonLink createLevel(String email, boolean makeMain, com.cricketlegend.domain.PersonLinkLevel level,
            com.cricketlegend.domain.LinkPreset preset) {
        return invitations.create(subject, club, email, makeMain, LinkGrantedVia.AGENT_INVITE, sender, "me@example.com", level, preset);
    }

    @Test
    void aContactInvitationHasEverySwitchOn() {
        PersonLink link = createLevel("a@example.com", false, null, null);

        assertThat(link.getLevel()).isEqualTo(com.cricketlegend.domain.PersonLinkLevel.CONTACT);
        assertThat(link.isCanStatsResults() && link.isCanSchedule() && link.isCanAvailability() && link.isCanUpdates()
                && link.isCanEditProfile()).isTrue();
    }

    @Test
    void aPlayerInvitationForAJuniorDefaultsToTheJuniorSwitches() {
        when(personRepository.findById(subject)).thenReturn(Optional.of(
                Person.builder().id(subject).dateOfBirth(java.time.LocalDate.now().minusYears(12)).build()));

        PersonLink link = createLevel("kid@example.com", false, com.cricketlegend.domain.PersonLinkLevel.PLAYER, null);

        assertThat(link.getLevel()).isEqualTo(com.cricketlegend.domain.PersonLinkLevel.PLAYER);
        assertThat(link.isCanAvailability()).isFalse();
        assertThat(link.isCanEditProfile()).isFalse();
        assertThat(link.isCanStatsResults() && link.isCanSchedule() && link.isCanUpdates()).isTrue();
    }

    @Test
    void aPlayerInvitationForAnAdultDefaultsToEverySwitchOnAndAnExplicitPresetWins() {
        when(personRepository.findById(subject)).thenReturn(Optional.of(
                Person.builder().id(subject).dateOfBirth(java.time.LocalDate.of(1990, 1, 1)).build()));

        PersonLink adult = createLevel("a@example.com", false, com.cricketlegend.domain.PersonLinkLevel.PLAYER, null);
        PersonLink forcedJunior = createLevel("b@example.com", false, com.cricketlegend.domain.PersonLinkLevel.PLAYER,
                com.cricketlegend.domain.LinkPreset.PLAYER_JUNIOR);

        assertThat(adult.isCanAvailability() && adult.isCanEditProfile()).isTrue();
        assertThat(forcedJunior.isCanAvailability() || forcedJunior.isCanEditProfile()).isFalse();
    }

    @Test
    void aHandOverIsOnlyForAContactAndAFollowerIsNeverMadeHere() {
        assertThatThrownBy(() -> createLevel("a@example.com", true, com.cricketlegend.domain.PersonLinkLevel.PLAYER, null))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> createLevel("a@example.com", false, com.cricketlegend.domain.PersonLinkLevel.FOLLOWER, null))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> createLevel("a@example.com", false, com.cricketlegend.domain.PersonLinkLevel.CONTACT,
                com.cricketlegend.domain.LinkPreset.PLAYER_ADULT)).isInstanceOf(ValidationException.class);
        verify(personLinkRepository, never()).save(any());
    }

    @Test
    void aFollowerByEmailHasNoClubNoTokenAndStatsAndResultsOnly() {
        LinkInvitations.FollowerInvite made = invitations.createFollower(subject, " Fan@Example.com ", LinkGrantedVia.AGENT_INVITE, sender, "me@example.com");

        assertThat(made.token()).isNull();
        PersonLink link = made.link();
        assertThat(link.getInvitedEmail()).isEqualTo("fan@example.com");
        assertThat(link.getClubId()).isNull();
        assertThat(link.getInviteTokenHash()).isNull();
        assertThat(link.getLevel()).isEqualTo(com.cricketlegend.domain.PersonLinkLevel.FOLLOWER);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.isCanStatsResults()).isTrue();
        assertThat(link.isCanSchedule() || link.isCanAvailability() || link.isCanUpdates() || link.isCanEditProfile()).isFalse();
    }

    @Test
    void aFollowerByShareLinkHoldsOnlyTheHashOfTheTokenItReturns() {
        LinkInvitations.FollowerInvite made = invitations.createFollower(subject, "  ", LinkGrantedVia.AGENT_INVITE, sender, "me@example.com");

        assertThat(made.token()).isNotBlank();
        assertThat(made.link().getInvitedEmail()).isNull();
        assertThat(made.link().getInviteTokenHash()).isEqualTo(FollowInviteTokens.hash(made.token())).isNotEqualTo(made.token());
    }

    @Test
    void activatingAFollowerRefusesTheSubjectThemselvesAndAnyoneAlreadyConnected() {
        PersonLink link = PersonLink.builder().id(UUID.randomUUID()).subjectPersonId(subject).inviteTokenHash("h")
                .level(com.cricketlegend.domain.PersonLinkLevel.FOLLOWER).status(PersonLinkStatus.INVITED).build();
        Person self = Person.builder().id(subject).build();
        assertThatThrownBy(() -> invitations.activateFollower(link, self)).isInstanceOf(ValidationException.class);

        Person fan = Person.builder().id(UUID.randomUUID()).build();
        when(personLinkRepository.findByAccountPersonIdAndSubjectPersonIdAndStatusIn(any(), any(), any()))
                .thenReturn(List.of(PersonLink.builder().build()));
        assertThatThrownBy(() -> invitations.activateFollower(link, fan)).isInstanceOf(ConflictException.class);
        assertThat(link.getStatus()).isEqualTo(PersonLinkStatus.INVITED);
        assertThat(link.getInviteTokenHash()).isEqualTo("h");
    }
}
