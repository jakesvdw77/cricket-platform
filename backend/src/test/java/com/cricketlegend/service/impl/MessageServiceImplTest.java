package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.MessageRecipient;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerSection;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.dto.MessageAudiencesDto;
import com.cricketlegend.dto.MessageDto;
import com.cricketlegend.dto.MessageRecipientDto;
import com.cricketlegend.dto.MessageSummaryDto;
import com.cricketlegend.dto.SendMessageRequest;
import com.cricketlegend.exception.MessageAudienceEmptyException;
import com.cricketlegend.exception.MessageNotFoundException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.mapper.MessageMapperImpl;
import com.cricketlegend.repository.MessageReadCountView;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MessageRecipientView;
import com.cricketlegend.repository.MessageRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.PlayerSectionRepository;
import com.cricketlegend.repository.SectionRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.support.MessageAudienceResolver;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/161-communication.md, Unit: the send rules per audience for a restricted and an unrestricted caller (rule 5),
 * trimming and limits (rule 3), the stored label, the delete rules (rule 7), the manager list reach (rule 6) and the
 * recipients endpoint. Collaborators are mocked; the mapper is the real generated one.
 */
class MessageServiceImplTest {

    private final UUID clubId = UUID.randomUUID();
    private final UUID caller = UUID.randomUUID();
    private final UUID otherSender = UUID.randomUUID();
    private final UUID u13 = UUID.randomUUID();
    private final UUID seniors = UUID.randomUUID();
    private final Authentication auth = new TestingAuthenticationToken("manager", "x");

    private AccessService access;
    private MessageRepository messages;
    private MessageRecipientRepository recipients;
    private MessageAudienceResolver resolver;
    private PersonRepository persons;
    private SectionRepository sections;
    private TeamRepository teams;
    private PlayerProfileRepository profiles;
    private PlayerSectionRepository playerSections;
    private MessageServiceImpl service;

    @BeforeEach
    void setUp() {
        access = mock(AccessService.class);
        messages = mock(MessageRepository.class);
        recipients = mock(MessageRecipientRepository.class);
        resolver = mock(MessageAudienceResolver.class);
        persons = mock(PersonRepository.class);
        sections = mock(SectionRepository.class);
        teams = mock(TeamRepository.class);
        profiles = mock(PlayerProfileRepository.class);
        playerSections = mock(PlayerSectionRepository.class);
        service = new MessageServiceImpl(
                access, messages, recipients, resolver, new MessageMapperImpl(), persons, sections, teams, profiles, playerSections);

        when(access.resolveCurrentPersonId(auth)).thenReturn(caller);
        when(persons.findAllById(anyCollection())).thenReturn(List.of(
                Person.builder().id(caller).firstName("Casey").lastName("Manager").build(),
                Person.builder().id(otherSender).firstName("Olive").lastName("Other").build()));
        when(messages.save(any(Message.class))).thenAnswer(inv -> {
            Message m = inv.getArgument(0);
            if (m.getId() == null) {
                m.setId(UUID.randomUUID());
            }
            return m;
        });
        when(recipients.countByMessageIds(anyCollection())).thenReturn(List.of());
        unrestrictedSend();
    }

    private void unrestrictedSend() {
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_SEND)).thenReturn(Optional.empty());
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_VIEW)).thenReturn(Optional.empty());
    }

    private void restricted(UUID... reach) {
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_SEND)).thenReturn(Optional.of(Set.of(reach)));
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_VIEW)).thenReturn(Optional.of(Set.of(reach)));
    }

    private static SendMessageRequest request(MessageAudienceType type, UUID section, UUID team, UUID player, String subject, String body) {
        return new SendMessageRequest(type, section, team, player, subject, body);
    }

    private SendMessageRequest clubMessage() {
        return request(MessageAudienceType.CLUB, null, null, null, "Kit", "Bring it");
    }

    private Section section(UUID id, String name, boolean active) {
        return Section.builder().id(id).clubId(clubId).name(name).active(active).build();
    }

    private Team team(UUID id, String name, UUID sectionId, boolean active) {
        return Team.builder().id(id).clubId(clubId).sectionId(sectionId).name(name).active(active).build();
    }

    private Message stored(MessageAudienceType type, UUID sender, UUID section, UUID team, UUID player) {
        return Message.builder().id(UUID.randomUUID()).clubId(clubId).audienceType(type).sectionId(section).teamId(team)
                .playerProfileId(player).audienceLabel("label").subject("Subject").body("Body").sentByPersonId(sender)
                .sentAt(Instant.parse("2026-11-01T10:00:00Z")).build();
    }

    private void visible(Message m) {
        when(messages.findVisibleForManager(eq(m.getId()), eq(clubId), anyBoolean(), anyCollection())).thenReturn(Optional.of(m));
    }

    private Message savedMessage() {
        ArgumentCaptor<Message> captor = ArgumentCaptor.forClass(Message.class);
        verify(messages).save(captor.capture());
        return captor.getValue();
    }

    // ---------------------------------------------------------------- send: audiences and access (rule 5)

    @Test
    void anUnrestrictedCallerSendsToTheWholeClubAndRecipientsAreStoredOnePerPlayer() {
        UUID p1 = UUID.randomUUID();
        UUID p2 = UUID.randomUUID();
        UUID p3 = UUID.randomUUID();
        when(resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null)).thenReturn(List.of(p1, p2, p3));

        MessageSummaryDto dto = service.send(auth, clubId, request(MessageAudienceType.CLUB, null, null, null, "  Kit day  ", "  Bring whites\nand a hat  "));

        Message saved = savedMessage();
        assertThat(saved.getClubId()).isEqualTo(clubId);
        assertThat(saved.getAudienceType()).isEqualTo(MessageAudienceType.CLUB);
        assertThat(saved.getAudienceLabel()).isEqualTo("Whole club");
        assertThat(saved.getSubject()).isEqualTo("Kit day");
        assertThat(saved.getBody()).isEqualTo("Bring whites\nand a hat");
        assertThat(saved.getSentByPersonId()).isEqualTo(caller);
        assertThat(saved.getSentAt()).isNotNull();
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<MessageRecipient>> rows = ArgumentCaptor.forClass(Iterable.class);
        verify(recipients).saveAll(rows.capture());
        assertThat(rows.getValue()).extracting(MessageRecipient::getPlayerProfileId).containsExactly(p1, p2, p3);
        assertThat(rows.getValue()).allSatisfy(r -> {
            assertThat(r.getMessageId()).isEqualTo(saved.getId());
            assertThat(r.getReadAt()).isNull();
        });
        assertThat(dto.recipientCount()).isEqualTo(3);
        assertThat(dto.readCount()).isZero();
        assertThat(dto.canDelete()).isTrue();
        assertThat(dto.sentByName()).isEqualTo("Casey Manager");
        assertThat(dto.snippet()).isEqualTo("Bring whites");
    }

    @Test
    void aRestrictedCallerCannotMessageTheWholeClubAndNothingIsWritten() {
        restricted(u13);

        assertThatThrownBy(() -> service.send(auth, clubId, clubMessage())).isInstanceOf(AccessDeniedException.class);

        verify(messages, never()).save(any());
        verify(recipients, never()).saveAll(any());
        verifyNoInteractions(resolver);
    }

    @Test
    void aSectionMessageIsLabelledAndNeedsTheSectionInReach() {
        when(sections.findById(u13)).thenReturn(Optional.of(section(u13, "U13", true)));
        when(resolver.resolve(clubId, MessageAudienceType.SECTION, u13, null, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.SECTION, u13, null, null, "Nets", "Tuesday"));

        assertThat(savedMessage().getAudienceLabel()).isEqualTo("Section: U13");
        assertThat(savedMessage().getSectionId()).isEqualTo(u13);
        verify(access).assertCan(auth, clubId, Permission.COMMUNICATION_SEND, u13);
    }

    @Test
    void aRestrictedCallerOutsideTheSectionIsRefusedWith403() {
        restricted(u13);
        when(sections.findById(seniors)).thenReturn(Optional.of(section(seniors, "Seniors", true)));
        doThrow(new AccessDeniedException("no")).when(access).assertCan(auth, clubId, Permission.COMMUNICATION_SEND, seniors);

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.SECTION, seniors, null, null, "Nets", "Tuesday")))
                .isInstanceOf(AccessDeniedException.class);

        verify(messages, never()).save(any());
        verifyNoInteractions(resolver);
    }

    @Test
    void aSectionOfAnotherClubIsNotFound() {
        Section foreign = Section.builder().id(seniors).clubId(UUID.randomUUID()).name("Foreign").active(true).build();
        when(sections.findById(seniors)).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.SECTION, seniors, null, null, "S", "B")))
                .isInstanceOf(NotFoundException.class);
        verify(access, never()).assertCan(any(), any(), any(), any());
    }

    @Test
    void theIdThatMatchesTheAudienceIsRequired() {
        for (SendMessageRequest bad : List.of(
                request(MessageAudienceType.SECTION, null, null, null, "S", "B"),
                request(MessageAudienceType.TEAM, null, null, null, "S", "B"),
                request(MessageAudienceType.PLAYER, null, null, null, "S", "B"))) {
            assertThatThrownBy(() -> service.send(auth, clubId, bad)).isInstanceOf(ValidationException.class);
        }
        verify(messages, never()).save(any());
    }

    @Test
    void aTeamMessageIsLabelledAndChecksTheTeamsSection() {
        UUID teamId = UUID.randomUUID();
        when(teams.findById(teamId)).thenReturn(Optional.of(team(teamId, "Villagers U13 A", u13, true)));
        when(resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.TEAM, null, teamId, null, "Match", "Saturday"));

        assertThat(savedMessage().getAudienceLabel()).isEqualTo("Team: Villagers U13 A");
        assertThat(savedMessage().getTeamId()).isEqualTo(teamId);
        verify(access).assertCanAnySection(auth, clubId, Permission.COMMUNICATION_SEND, List.of(u13));
    }

    @Test
    void aTeamWithoutASectionIsCheckedAgainstNoSections() {
        UUID teamId = UUID.randomUUID();
        when(teams.findById(teamId)).thenReturn(Optional.of(team(teamId, "Loose", null, true)));
        when(resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.TEAM, null, teamId, null, "S", "B"));

        verify(access).assertCanAnySection(auth, clubId, Permission.COMMUNICATION_SEND, List.of());
    }

    @Test
    void aRestrictedCallerIsRefusedForATeamOutsideTheirSections() {
        UUID teamId = UUID.randomUUID();
        restricted(u13);
        when(teams.findById(teamId)).thenReturn(Optional.of(team(teamId, "Seniors 1", seniors, true)));
        doThrow(new AccessDeniedException("no")).when(access)
                .assertCanAnySection(auth, clubId, Permission.COMMUNICATION_SEND, List.of(seniors));

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.TEAM, null, teamId, null, "S", "B")))
                .isInstanceOf(AccessDeniedException.class);
        verify(messages, never()).save(any());
    }

    @Test
    void aTeamOfAnotherClubIsNotFound() {
        UUID teamId = UUID.randomUUID();
        when(teams.findById(teamId)).thenReturn(Optional.of(Team.builder().id(teamId).clubId(UUID.randomUUID()).name("x").build()));

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.TEAM, null, teamId, null, "S", "B")))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void aPlayerMessageIsLabelledWithTheNameAndNeedsOneOfThePlayersSectionsInReach() {
        UUID playerId = UUID.randomUUID();
        UUID personId = UUID.randomUUID();
        when(profiles.findById(playerId)).thenReturn(Optional.of(PlayerProfile.builder().id(playerId).clubId(clubId).personId(personId).active(true).build()));
        when(persons.findById(personId)).thenReturn(Optional.of(Person.builder().id(personId).firstName("Sam").lastName("Lee").build()));
        when(playerSections.findByPlayerProfileId(playerId)).thenReturn(List.of(
                PlayerSection.builder().playerProfileId(playerId).sectionId(u13).build(),
                PlayerSection.builder().playerProfileId(playerId).sectionId(seniors).build()));
        when(resolver.resolve(clubId, MessageAudienceType.PLAYER, null, null, playerId)).thenReturn(List.of(playerId));

        service.send(auth, clubId, request(MessageAudienceType.PLAYER, null, null, playerId, "Hello", "Sam"));

        assertThat(savedMessage().getAudienceLabel()).isEqualTo("Player: Sam Lee");
        assertThat(savedMessage().getPlayerProfileId()).isEqualTo(playerId);
        verify(access).assertCanAnySection(auth, clubId, Permission.COMMUNICATION_SEND, List.of(u13, seniors));
    }

    @Test
    void aPlayerWhoseSectionsAreAllOutsideTheCallersReachIsRefused() {
        UUID playerId = UUID.randomUUID();
        restricted(u13);
        when(profiles.findById(playerId)).thenReturn(Optional.of(PlayerProfile.builder().id(playerId).clubId(clubId).personId(UUID.randomUUID()).active(true).build()));
        when(playerSections.findByPlayerProfileId(playerId)).thenReturn(List.of(PlayerSection.builder().playerProfileId(playerId).sectionId(seniors).build()));
        doThrow(new AccessDeniedException("no")).when(access)
                .assertCanAnySection(auth, clubId, Permission.COMMUNICATION_SEND, List.of(seniors));

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.PLAYER, null, null, playerId, "S", "B")))
                .isInstanceOf(AccessDeniedException.class);
        verify(messages, never()).save(any());
    }

    @Test
    void aPlayerOfAnotherClubIsNotFound() {
        UUID playerId = UUID.randomUUID();
        when(profiles.findById(playerId)).thenReturn(Optional.of(PlayerProfile.builder().id(playerId).clubId(UUID.randomUUID()).build()));

        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.PLAYER, null, null, playerId, "S", "B")))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void aVeryLongNameIsCutSoTheStoredLabelNeverExceedsTheColumn() {
        when(sections.findById(u13)).thenReturn(Optional.of(section(u13, "x".repeat(300), true)));
        when(resolver.resolve(clubId, MessageAudienceType.SECTION, u13, null, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.SECTION, u13, null, null, "S", "B"));

        assertThat(savedMessage().getAudienceLabel()).hasSize(160).startsWith("Section: x");
    }

    @Test
    void anAudienceWithNobodyInItIsRefusedAndNothingIsWritten() {
        when(resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null)).thenThrow(new MessageAudienceEmptyException());

        assertThatThrownBy(() -> service.send(auth, clubId, clubMessage()))
                .isInstanceOf(MessageAudienceEmptyException.class)
                .hasMessage("There is nobody to send this to");
        verify(messages, never()).save(any());
        verify(recipients, never()).saveAll(any());
    }

    @Test
    void aCallerWithNoPersonRecordIsRefusedWith403() {
        when(access.resolveCurrentPersonId(auth)).thenReturn(null);

        assertThatThrownBy(() -> service.send(auth, clubId, clubMessage())).isInstanceOf(AccessDeniedException.class);
        verify(messages, never()).save(any());
    }

    // ---------------------------------------------------------------- send: plain text (rule 3)

    @Test
    void subjectAndBodyAtTheLimitAreAcceptedAndCountedAfterTrimming() {
        when(resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.CLUB, null, null, null, "  " + "s".repeat(120) + "  ", "\n" + "b".repeat(2000) + "  "));

        assertThat(savedMessage().getSubject()).hasSize(120);
        assertThat(savedMessage().getBody()).hasSize(2000);
    }

    @Test
    void markupAndUrlsAreStoredLiterally() {
        when(resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null)).thenReturn(List.of(UUID.randomUUID()));

        service.send(auth, clubId, request(MessageAudienceType.CLUB, null, null, null, "<b>Hi</b>", "<script>x</script> https://example.com **bold**"));

        assertThat(savedMessage().getSubject()).isEqualTo("<b>Hi</b>");
        assertThat(savedMessage().getBody()).isEqualTo("<script>x</script> https://example.com **bold**");
    }

    @Test
    void aMissingBlankOrOverlongSubjectOrBodyIsABadRequestAndNothingIsWritten() {
        List<SendMessageRequest> bad = List.of(
                request(MessageAudienceType.CLUB, null, null, null, null, "Body"),
                request(MessageAudienceType.CLUB, null, null, null, "   ", "Body"),
                request(MessageAudienceType.CLUB, null, null, null, "s".repeat(121), "Body"),
                request(MessageAudienceType.CLUB, null, null, null, "Subject", null),
                request(MessageAudienceType.CLUB, null, null, null, "Subject", " \n\t "),
                request(MessageAudienceType.CLUB, null, null, null, "Subject", "b".repeat(2001)));
        for (SendMessageRequest request : bad) {
            assertThatThrownBy(() -> service.send(auth, clubId, request)).isInstanceOf(ValidationException.class);
        }
        verify(messages, never()).save(any());
        verifyNoInteractions(resolver);
    }

    @Test
    void validationMessagesNameTheFieldAndTheLimit() {
        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.CLUB, null, null, null, "", "B")))
                .hasMessage("Subject is required");
        assertThatThrownBy(() -> service.send(auth, clubId, request(MessageAudienceType.CLUB, null, null, null, "S", "b".repeat(2001))))
                .hasMessage("Message must be at most 2000 characters");
    }

    // ---------------------------------------------------------------- delete (rule 7)

    @Test
    void theSenderCanAlwaysDeleteTheirOwnMessageEvenWhenRestrictedAndItIsAClubMessage() {
        restricted(u13);
        Message m = stored(MessageAudienceType.CLUB, caller, null, null, null);
        visible(m);

        service.delete(auth, clubId, m.getId());

        assertThat(m.getDeletedAt()).isNotNull();
        assertThat(m.getDeletedByPersonId()).isEqualTo(caller);
        verify(messages).save(m);
    }

    @Test
    void anUnrestrictedSendHolderCanDeleteAnyMessageIncludingAClubMessageOfSomeoneElse() {
        Message m = stored(MessageAudienceType.CLUB, otherSender, null, null, null);
        visible(m);

        service.delete(auth, clubId, m.getId());

        assertThat(m.getDeletedAt()).isNotNull();
        assertThat(m.getDeletedByPersonId()).isEqualTo(caller);
    }

    @Test
    void aSectionHolderCannotDeleteSomeoneElsesClubMessage() {
        restricted(u13);
        Message m = stored(MessageAudienceType.CLUB, otherSender, null, null, null);
        visible(m);

        assertThatThrownBy(() -> service.delete(auth, clubId, m.getId())).isInstanceOf(AccessDeniedException.class);

        assertThat(m.getDeletedAt()).isNull();
        verify(messages, never()).save(any());
    }

    @Test
    void aSectionHolderDeletesAnotherManagersSectionMessageOnlyWhenTheSectionIsInReach() {
        restricted(u13);
        Message inside = stored(MessageAudienceType.SECTION, otherSender, u13, null, null);
        Message outside = stored(MessageAudienceType.SECTION, otherSender, seniors, null, null);
        visible(inside);
        visible(outside);

        service.delete(auth, clubId, inside.getId());
        assertThat(inside.getDeletedAt()).isNotNull();

        assertThatThrownBy(() -> service.delete(auth, clubId, outside.getId())).isInstanceOf(AccessDeniedException.class);
        assertThat(outside.getDeletedAt()).isNull();
    }

    @Test
    void aTeamMessageIsDeletableThroughTheTeamsSection() {
        UUID inTeam = UUID.randomUUID();
        UUID outTeam = UUID.randomUUID();
        restricted(u13);
        when(teams.findAllById(anyCollection())).thenAnswer(inv -> {
            Set<UUID> ids = Set.copyOf((java.util.Collection<UUID>) inv.getArgument(0));
            return ids.contains(inTeam) ? List.of(team(inTeam, "In", u13, true)) : List.of(team(outTeam, "Out", seniors, true));
        });
        Message inside = stored(MessageAudienceType.TEAM, otherSender, null, inTeam, null);
        Message outside = stored(MessageAudienceType.TEAM, otherSender, null, outTeam, null);
        visible(inside);
        visible(outside);

        service.delete(auth, clubId, inside.getId());
        assertThat(inside.getDeletedAt()).isNotNull();
        assertThatThrownBy(() -> service.delete(auth, clubId, outside.getId())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aPlayerMessageIsDeletableWhenAnyOfThePlayersSectionsIsInReach() {
        UUID playerId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        restricted(u13);
        when(playerSections.findByPlayerProfileIdIn(anyCollection())).thenAnswer(inv -> {
            Set<UUID> ids = Set.copyOf((java.util.Collection<UUID>) inv.getArgument(0));
            return ids.contains(playerId)
                    ? List.of(PlayerSection.builder().playerProfileId(playerId).sectionId(seniors).build(),
                            PlayerSection.builder().playerProfileId(playerId).sectionId(u13).build())
                    : List.of(PlayerSection.builder().playerProfileId(strangerId).sectionId(seniors).build());
        });
        Message inside = stored(MessageAudienceType.PLAYER, otherSender, null, null, playerId);
        Message outside = stored(MessageAudienceType.PLAYER, otherSender, null, null, strangerId);
        visible(inside);
        visible(outside);

        service.delete(auth, clubId, inside.getId());
        assertThat(inside.getDeletedAt()).isNotNull();
        assertThatThrownBy(() -> service.delete(auth, clubId, outside.getId())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aCallerWithViewOnlyCanDeleteOnlyTheirOwnMessage() {
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_SEND)).thenReturn(Optional.of(Set.of()));
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_VIEW)).thenReturn(Optional.of(Set.of(u13)));
        Message own = stored(MessageAudienceType.SECTION, caller, u13, null, null);
        Message others = stored(MessageAudienceType.SECTION, otherSender, u13, null, null);
        visible(own);
        visible(others);

        service.delete(auth, clubId, own.getId());
        assertThat(own.getDeletedAt()).isNotNull();
        assertThatThrownBy(() -> service.delete(auth, clubId, others.getId())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void deletingAnAlreadyDeletedInvisibleOrUnknownMessageIsNotFound() {
        when(messages.findVisibleForManager(any(), eq(clubId), anyBoolean(), anyCollection())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete(auth, clubId, UUID.randomUUID())).isInstanceOf(MessageNotFoundException.class);
        verify(messages, never()).save(any());
    }

    // ---------------------------------------------------------------- list, get (rule 6)

    @Test
    void theListPassesTheCallersReachAndFiltersAndEnrichesEachRowFromOneBatch() {
        restricted(u13);
        Message mine = stored(MessageAudienceType.SECTION, caller, u13, null, null);
        Message theirs = stored(MessageAudienceType.CLUB, otherSender, null, null, null);
        when(messages.findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(mine, theirs), PageRequest.of(0, 20), 2));
        MessageReadCountView mineCount = counts(mine.getId(), 5, 2);
        when(recipients.countByMessageIds(anyCollection())).thenReturn(List.of(mineCount));

        Page<MessageSummaryDto> page = service.list(auth, clubId, MessageAudienceType.SECTION, "Nets_%", 0, 20);

        ArgumentCaptor<Boolean> filterType = ArgumentCaptor.forClass(Boolean.class);
        ArgumentCaptor<MessageAudienceType> type = ArgumentCaptor.forClass(MessageAudienceType.class);
        ArgumentCaptor<String> pattern = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Boolean> unrestricted = ArgumentCaptor.forClass(Boolean.class);
        ArgumentCaptor<java.util.Collection<UUID>> ids = ArgumentCaptor.forClass(java.util.Collection.class);
        verify(messages).findPageForManager(eq(clubId), filterType.capture(), type.capture(), pattern.capture(), unrestricted.capture(), ids.capture(), any(Pageable.class));
        assertThat(filterType.getValue()).isTrue();
        assertThat(type.getValue()).isEqualTo(MessageAudienceType.SECTION);
        assertThat(pattern.getValue()).isEqualTo("%nets!_!%%");
        assertThat(unrestricted.getValue()).isFalse();
        assertThat(ids.getValue()).containsExactly(u13);

        assertThat(page.getTotalElements()).isEqualTo(2);
        MessageSummaryDto first = page.getContent().get(0);
        assertThat(first.recipientCount()).isEqualTo(5);
        assertThat(first.readCount()).isEqualTo(2);
        assertThat(first.canDelete()).isTrue(); // own message
        assertThat(first.sentByName()).isEqualTo("Casey Manager");
        MessageSummaryDto second = page.getContent().get(1);
        assertThat(second.recipientCount()).isZero();
        assertThat(second.canDelete()).isFalse(); // someone else's club message, section reach only
        assertThat(second.sentByName()).isEqualTo("Olive Other");
        verify(recipients).countByMessageIds(anyCollection());
    }

    @Test
    void anUnrestrictedCallerListsWithoutATypeFilterAndEveryoneElsesMessagesAreDeletable() {
        Message theirs = stored(MessageAudienceType.CLUB, otherSender, null, null, null);
        when(messages.findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(theirs)));

        Page<MessageSummaryDto> page = service.list(auth, clubId, null, null, null, null);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        ArgumentCaptor<Boolean> filterType = ArgumentCaptor.forClass(Boolean.class);
        ArgumentCaptor<String> pattern = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Boolean> unrestricted = ArgumentCaptor.forClass(Boolean.class);
        ArgumentCaptor<java.util.Collection<UUID>> ids = ArgumentCaptor.forClass(java.util.Collection.class);
        verify(messages).findPageForManager(eq(clubId), filterType.capture(), any(), pattern.capture(), unrestricted.capture(), ids.capture(), pageable.capture());
        assertThat(filterType.getValue()).isFalse();
        assertThat(pattern.getValue()).isEqualTo("%");
        assertThat(unrestricted.getValue()).isTrue();
        assertThat(ids.getValue()).isNotEmpty(); // the query needs a non-empty list even when it is ignored
        assertThat(pageable.getValue().getPageSize()).isEqualTo(20);
        assertThat(page.getContent().get(0).canDelete()).isTrue();
    }

    @Test
    void aCallerWithNoReachGetsAnUnmatchableIdNotAnEmptyList() {
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_VIEW)).thenReturn(Optional.of(Set.of()));
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_SEND)).thenReturn(Optional.of(Set.of()));
        when(messages.findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), any(Pageable.class)))
                .thenReturn(Page.empty());

        service.list(auth, clubId, null, null, 0, 20);

        ArgumentCaptor<java.util.Collection<UUID>> ids = ArgumentCaptor.forClass(java.util.Collection.class);
        verify(messages).findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), eq(false), ids.capture(), any(Pageable.class));
        assertThat(ids.getValue()).hasSize(1).doesNotContain(u13);
    }

    @Test
    void aSubjectSearchLongerThanOneHundredCharactersIsRefusedLikeTheHubSearch() {
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_VIEW)).thenReturn(Optional.empty());
        when(access.sectionIdsFor(auth, clubId, Permission.COMMUNICATION_SEND)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.list(auth, clubId, null, "x".repeat(101), 0, 20))
                .isInstanceOf(com.cricketlegend.exception.ValidationException.class);
        verify(messages, never()).findPageForManager(any(), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), any(Pageable.class));
    }

    @Test
    void aPageSizeAboveFiftyIsCappedWhenTheServiceBuildsThePageRequest() {
        when(messages.findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), any(Pageable.class)))
                .thenReturn(Page.empty());

        service.list(auth, clubId, null, null, 2, 500);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(messages).findPageForManager(eq(clubId), anyBoolean(), any(), anyString(), anyBoolean(), anyCollection(), pageable.capture());
        assertThat(pageable.getValue().getPageNumber()).isEqualTo(2);
        assertThat(pageable.getValue().getPageSize()).isEqualTo(50);
    }

    @Test
    void getReturnsTheFullMessageWithCountsAndTheDeleteFlag() {
        Message m = stored(MessageAudienceType.SECTION, otherSender, u13, null, null);
        m.setBody("Line one\nLine two");
        visible(m);
        when(recipients.countByMessageIds(anyCollection())).thenReturn(List.of(counts(m.getId(), 10, 4)));

        MessageDto dto = service.get(auth, clubId, m.getId());

        assertThat(dto.body()).isEqualTo("Line one\nLine two");
        assertThat(dto.recipientCount()).isEqualTo(10);
        assertThat(dto.readCount()).isEqualTo(4);
        assertThat(dto.sentByName()).isEqualTo("Olive Other");
        assertThat(dto.canDelete()).isTrue(); // unrestricted holder
    }

    @Test
    void getIsNotFoundWhenTheMessageIsDeletedForeignOrOutsideTheCallersArea() {
        when(messages.findVisibleForManager(any(), eq(clubId), anyBoolean(), anyCollection())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(auth, clubId, UUID.randomUUID())).isInstanceOf(MessageNotFoundException.class);
    }

    // ---------------------------------------------------------------- recipients

    @Test
    void recipientsParsesTheStatusAndBuildsNamesFromTheView() {
        Message m = stored(MessageAudienceType.CLUB, caller, null, null, null);
        visible(m);
        UUID playerId = UUID.randomUUID();
        Instant readAt = Instant.parse("2026-11-02T08:00:00Z");
        MessageRecipientView read = view(playerId, "Sam", "Lee", readAt);
        MessageRecipientView unread = view(UUID.randomUUID(), "Ann", null, null);
        when(recipients.findRecipients(eq(m.getId()), anyString(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(read, unread)));

        Page<MessageRecipientDto> page = service.recipients(auth, clubId, m.getId(), "read", null, null);

        verify(recipients).findRecipients(eq(m.getId()), eq("READ"), any(Pageable.class));
        assertThat(page.getContent()).extracting(MessageRecipientDto::playerName).containsExactly("Sam Lee", "Ann");
        assertThat(page.getContent().get(0).read()).isTrue();
        assertThat(page.getContent().get(0).readAt()).isEqualTo(readAt);
        assertThat(page.getContent().get(1).read()).isFalse();
    }

    @Test
    void recipientsStatusDefaultsToAllAndAcceptsUnread() {
        Message m = stored(MessageAudienceType.CLUB, caller, null, null, null);
        visible(m);
        when(recipients.findRecipients(eq(m.getId()), anyString(), any(Pageable.class))).thenReturn(Page.empty());

        service.recipients(auth, clubId, m.getId(), null, 0, 20);
        service.recipients(auth, clubId, m.getId(), "", 0, 20);
        service.recipients(auth, clubId, m.getId(), "all", 0, 20);
        service.recipients(auth, clubId, m.getId(), "unread", 0, 20);

        verify(recipients, org.mockito.Mockito.times(3)).findRecipients(eq(m.getId()), eq("ALL"), any(Pageable.class));
        verify(recipients).findRecipients(eq(m.getId()), eq("UNREAD"), any(Pageable.class));
    }

    @Test
    void anUnknownRecipientStatusIsABadRequest() {
        assertThatThrownBy(() -> service.recipients(auth, clubId, UUID.randomUUID(), "READ", 0, 20))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.recipients(auth, clubId, UUID.randomUUID(), "bogus", 0, 20))
                .isInstanceOf(ValidationException.class);
        verifyNoInteractions(recipients);
    }

    @Test
    void recipientsOfAnInvisibleOrDeletedMessageIsNotFound() {
        when(messages.findVisibleForManager(any(), eq(clubId), anyBoolean(), anyCollection())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.recipients(auth, clubId, UUID.randomUUID(), "all", 0, 20))
                .isInstanceOf(MessageNotFoundException.class);
        verify(recipients, never()).findRecipients(any(), anyString(), any());
    }

    // ---------------------------------------------------------------- audiences

    @Test
    void anUnrestrictedCallerIsOfferedTheWholeClubAndEveryActiveSectionAndTeamByName() {
        when(sections.findByClubId(clubId)).thenReturn(List.of(section(seniors, "seniors", true), section(u13, "U13", true), section(UUID.randomUUID(), "Gone", false)));
        UUID t1 = UUID.randomUUID();
        UUID t2 = UUID.randomUUID();
        when(teams.findByClubId(clubId)).thenReturn(List.of(team(t2, "Zebras", seniors, true), team(t1, "Alphas", u13, true), team(UUID.randomUUID(), "Old", u13, false)));

        MessageAudiencesDto dto = service.audiences(auth, clubId);

        assertThat(dto.club()).isTrue();
        assertThat(dto.sections()).extracting(s -> s.name()).containsExactly("seniors", "U13");
        assertThat(dto.teams()).extracting(t -> t.name()).containsExactly("Alphas", "Zebras");
    }

    @Test
    void aRestrictedCallerIsNeverOfferedTheWholeClubOrAnythingOutsideTheirReach() {
        restricted(u13);
        when(sections.findByClubId(clubId)).thenReturn(List.of(section(seniors, "Seniors", true), section(u13, "U13", true)));
        UUID mine = UUID.randomUUID();
        when(teams.findByClubId(clubId)).thenReturn(List.of(team(UUID.randomUUID(), "Seniors 1", seniors, true), team(mine, "U13 A", u13, true), team(UUID.randomUUID(), "Loose", null, true)));

        MessageAudiencesDto dto = service.audiences(auth, clubId);

        assertThat(dto.club()).isFalse();
        assertThat(dto.sections()).extracting(s -> s.id()).containsExactly(u13);
        assertThat(dto.teams()).extracting(t -> t.id()).containsExactly(mine);
        assertThat(dto.teams().get(0).sectionId()).isEqualTo(u13);
    }

    // ---------------------------------------------------------------- helpers

    private static MessageReadCountView counts(UUID messageId, long recipients, long read) {
        return new MessageReadCountView() {
            public UUID getMessageId() { return messageId; }
            public long getRecipientCount() { return recipients; }
            public long getReadCount() { return read; }
        };
    }

    private static MessageRecipientView view(UUID playerId, String first, String last, Instant readAt) {
        return new MessageRecipientView() {
            public UUID getPlayerProfileId() { return playerId; }
            public String getFirstName() { return first; }
            public String getLastName() { return last; }
            public Instant getReadAt() { return readAt; }
        };
    }
}
