package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.dto.MyMessageDto;
import com.cricketlegend.dto.MyMessagesMarkedDto;
import com.cricketlegend.dto.MyMessagesSummaryDto;
import com.cricketlegend.exception.MessageNotFoundException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MyMessageView;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MyPlayerAccess;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;

/** docs/specs/161-communication.md, Unit: the Hub side of messages for one held player. */
class MyMessageServiceImplTest {

    private final UUID clubId = UUID.randomUUID();
    private final UUID playerId = UUID.randomUUID();
    private final Authentication auth = new TestingAuthenticationToken("parent", "x");

    private MyPlayerAccess access;
    private MessageRecipientRepository recipients;
    private ClubRepository clubs;
    private MyMessageServiceImpl service;

    @BeforeEach
    void setUp() {
        access = mock(MyPlayerAccess.class);
        recipients = mock(MessageRecipientRepository.class);
        clubs = mock(ClubRepository.class);
        service = new MyMessageServiceImpl(access, recipients, clubs);

        PlayerProfile profile = PlayerProfile.builder().id(playerId).clubId(clubId).personId(UUID.randomUUID()).active(true).build();
        Person person = Person.builder().id(profile.getPersonId()).firstName("Sam").lastName("Lee").build();
        when(access.resolve(auth, "self:" + playerId, com.cricketlegend.service.support.PlayerArea.UPDATES)).thenReturn(new HeldPlayer("self:" + playerId, person, person, profile, null));
        when(clubs.findById(clubId)).thenReturn(Optional.of(Club.builder().id(clubId).name("Hillcrest CC").build()));
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class))).thenReturn(Page.empty());
    }

    private static final String KEY_PREFIX = "self:";

    private String key() {
        return KEY_PREFIX + playerId;
    }

    private static MyMessageView row(MessageAudienceType type, String label, Instant readAt) {
        UUID id = UUID.randomUUID();
        return new MyMessageView() {
            public UUID getId() { return id; }
            public String getSubject() { return "Subject"; }
            public String getBody() { return "Body\nline two"; }
            public MessageAudienceType getAudienceType() { return type; }
            public String getAudienceLabel() { return label; }
            public Instant getSentAt() { return Instant.parse("2026-11-01T10:00:00Z"); }
            public Instant getReadAt() { return readAt; }
        };
    }

    // ---------------------------------------------------------------- list: scope, q, paging

    @Test
    void scopeDefaultsToRecentAndRecentSinceIsThirtyDaysAgo() {
        for (String scope : new String[] {null, "", "  ", "recent"}) {
            service.list(auth, key(), scope, null, null, null);
        }

        ArgumentCaptor<Boolean> recentOnly = ArgumentCaptor.forClass(Boolean.class);
        ArgumentCaptor<Instant> since = ArgumentCaptor.forClass(Instant.class);
        verify(recipients, org.mockito.Mockito.times(4)).findInbox(eq(playerId), recentOnly.capture(), since.capture(), eq("%"), any(Pageable.class));
        assertThat(recentOnly.getAllValues()).containsOnly(true);
        Duration age = Duration.between(since.getValue(), Instant.now());
        assertThat(age).isBetween(Duration.ofDays(30).minusMinutes(1), Duration.ofDays(30).plusMinutes(1));
    }

    @Test
    void historyIsNotLimitedToRecent() {
        service.list(auth, key(), "history", null, 0, 20);

        verify(recipients).findInbox(eq(playerId), eq(false), any(), eq("%"), any(Pageable.class));
    }

    @Test
    void anUnknownScopeIsABadRequestAndTheRepositoryIsNotTouched() {
        assertThatThrownBy(() -> service.list(auth, key(), "all", null, 0, 20)).isInstanceOf(ValidationException.class);
        verifyNoInteractions(recipients);
    }

    @Test
    void searchTextIsLiteralLowerCasedAndAtMostOneHundredCharacters() {
        service.list(auth, key(), "history", "  50%_Off  ", 0, 20);
        verify(recipients).findInbox(eq(playerId), eq(false), any(), eq("%50!%!_off%"), any(Pageable.class));

        service.list(auth, key(), "history", "x".repeat(100), 0, 20);
        verify(recipients).findInbox(eq(playerId), eq(false), any(), eq("%" + "x".repeat(100) + "%"), any(Pageable.class));

        assertThatThrownBy(() -> service.list(auth, key(), "history", "x".repeat(101), 0, 20)).isInstanceOf(ValidationException.class);
    }

    @Test
    void aBlankSearchMatchesEverything() {
        service.list(auth, key(), "history", "   ", 0, 20);

        verify(recipients).findInbox(eq(playerId), eq(false), any(), eq("%"), any(Pageable.class));
    }

    @Test
    void pagingDefaultsToTwentyIsCappedAtFiftyAndANegativePageIsTheFirst() {
        service.list(auth, key(), "history", null, -1, 500);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(recipients).findInbox(eq(playerId), anyBoolean(), any(), anyString(), pageable.capture());
        assertThat(pageable.getValue().getPageNumber()).isZero();
        assertThat(pageable.getValue().getPageSize()).isEqualTo(50);
    }

    @Test
    void aKeyTheCallerDoesNotHoldIsRefusedBeforeAnythingIsRead() {
        when(access.resolve(auth, "someone-else", com.cricketlegend.service.support.PlayerArea.UPDATES)).thenThrow(new NotFoundException("Player not found"));

        assertThatThrownBy(() -> service.list(auth, "someone-else", "recent", null, 0, 20)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.summary(auth, "someone-else")).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.markRead(auth, "someone-else", UUID.randomUUID())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.markAllRead(auth, "someone-else")).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.get(auth, "someone-else", UUID.randomUUID())).isInstanceOf(NotFoundException.class);
        verifyNoInteractions(recipients);
    }

    // ---------------------------------------------------------------- audience labels (rule 10)

    @Test
    void aClubMessageShowsTheClubNameNotWholeClub() {
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(row(MessageAudienceType.CLUB, "Whole club", null)), PageRequest.of(0, 20), 1));

        MyMessageDto dto = service.list(auth, key(), "recent", null, 0, 20).getContent().get(0);

        assertThat(dto.audienceLabel()).isEqualTo("Hillcrest CC");
    }

    @Test
    void sectionAndTeamMessagesShowTheNameWithoutThePrefix() {
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(
                        row(MessageAudienceType.SECTION, "Section: U13", null),
                        row(MessageAudienceType.TEAM, "Team: Villagers U13 A", null))));

        List<MyMessageDto> content = service.list(auth, key(), "recent", null, 0, 20).getContent();

        assertThat(content).extracting(MyMessageDto::audienceLabel).containsExactly("U13", "Villagers U13 A");
    }

    @Test
    void aDirectMessageSaysDirectAndNeverTheStoredPlayerName() {
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(row(MessageAudienceType.PLAYER, "Player: Sam Lee", null))));

        MyMessageDto dto = service.list(auth, key(), "recent", null, 0, 20).getContent().get(0);

        assertThat(dto.audienceLabel()).isEqualTo("Direct");
        assertThat(dto.toString()).doesNotContain("Sam Lee");
    }

    @Test
    void aLabelThatIsJustThePrefixOrHasNoPrefixIsLeftAlone() {
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(
                        row(MessageAudienceType.SECTION, "Section: ", null),
                        row(MessageAudienceType.TEAM, "Renamed", null))));

        List<MyMessageDto> content = service.list(auth, key(), "recent", null, 0, 20).getContent();

        assertThat(content).extracting(MyMessageDto::audienceLabel).containsExactly("Section: ", "Renamed");
    }

    @Test
    void whenTheClubCannotBeFoundAClubMessageFallsBackToTheStoredLabel() {
        when(clubs.findById(clubId)).thenReturn(Optional.empty());
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(row(MessageAudienceType.CLUB, "Whole club", null))));

        assertThat(service.list(auth, key(), "recent", null, 0, 20).getContent().get(0).audienceLabel()).isEqualTo("Whole club");
    }

    @Test
    void readIsTrueExactlyWhenTheRecipientHasAReadAt() {
        when(recipients.findInbox(any(), anyBoolean(), any(), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(
                        row(MessageAudienceType.CLUB, "x", null),
                        row(MessageAudienceType.CLUB, "x", Instant.now()))));

        assertThat(service.list(auth, key(), "recent", null, 0, 20).getContent()).extracting(MyMessageDto::read).containsExactly(false, true);
    }

    // ---------------------------------------------------------------- summary, read, read-all, get

    @Test
    void summaryIsTheUnreadCountOfThisPlayer() {
        when(recipients.countUnread(playerId)).thenReturn(7L);

        MyMessagesSummaryDto dto = service.summary(auth, key());

        assertThat(dto.unreadCount()).isEqualTo(7);
    }

    @Test
    void markReadSetsTheReadTimeForThisPlayerAndMessage() {
        UUID messageId = UUID.randomUUID();
        when(recipients.existsActive(messageId, playerId)).thenReturn(true);

        service.markRead(auth, key(), messageId);

        ArgumentCaptor<Instant> now = ArgumentCaptor.forClass(Instant.class);
        verify(recipients).markRead(eq(messageId), eq(playerId), now.capture());
        assertThat(Duration.between(now.getValue(), Instant.now()).abs()).isLessThan(Duration.ofMinutes(1));
    }

    @Test
    void markReadTwiceIsNotAnErrorAndLeavesTheFirstTimeToTheGuardedUpdate() {
        UUID messageId = UUID.randomUUID();
        when(recipients.existsActive(messageId, playerId)).thenReturn(true);
        when(recipients.markRead(eq(messageId), eq(playerId), any())).thenReturn(1, 0);

        service.markRead(auth, key(), messageId);
        service.markRead(auth, key(), messageId);

        // the update only ever touches rows whose read_at is null; the repository integration test proves first wins
        verify(recipients, org.mockito.Mockito.times(2)).markRead(eq(messageId), eq(playerId), any());
    }

    @Test
    void markReadOfANonRecipientOrDeletedMessageIsNotFoundAndWritesNothing() {
        UUID messageId = UUID.randomUUID();
        when(recipients.existsActive(messageId, playerId)).thenReturn(false);

        assertThatThrownBy(() -> service.markRead(auth, key(), messageId)).isInstanceOf(MessageNotFoundException.class);
        verify(recipients, never()).markRead(any(), any(), any());
    }

    @Test
    void markAllReadReturnsHowManyWereMarked() {
        when(recipients.markAllRead(eq(playerId), any())).thenReturn(4);

        MyMessagesMarkedDto dto = service.markAllRead(auth, key());

        assertThat(dto.marked()).isEqualTo(4);
    }

    @Test
    void markAllReadWithNothingUnreadMarksZero() {
        when(recipients.markAllRead(eq(playerId), any())).thenReturn(0);

        assertThat(service.markAllRead(auth, key()).marked()).isZero();
    }

    @Test
    void getReturnsTheFullMessageForARecipientWithoutMarkingItRead() {
        MyMessageView view = row(MessageAudienceType.CLUB, "Whole club", null);
        when(recipients.findOneForPlayer(view.getId(), playerId)).thenReturn(Optional.of(view));

        MyMessageDto dto = service.get(auth, key(), view.getId());

        assertThat(dto.body()).isEqualTo("Body\nline two");
        assertThat(dto.audienceLabel()).isEqualTo("Hillcrest CC");
        assertThat(dto.read()).isFalse();
        verify(recipients, never()).markRead(any(), any(), any());
    }

    @Test
    void getOfANonRecipientOrDeletedMessageIsNotFound() {
        when(recipients.findOneForPlayer(any(), eq(playerId))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(auth, key(), UUID.randomUUID())).isInstanceOf(MessageNotFoundException.class);
    }
}
