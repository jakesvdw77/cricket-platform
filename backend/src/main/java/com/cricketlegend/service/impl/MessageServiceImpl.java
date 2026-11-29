package com.cricketlegend.service.impl;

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
import com.cricketlegend.dto.MessageAudienceSectionDto;
import com.cricketlegend.dto.MessageAudienceTeamDto;
import com.cricketlegend.dto.MessageAudiencesDto;
import com.cricketlegend.dto.MessageDto;
import com.cricketlegend.dto.MessageRecipientDto;
import com.cricketlegend.dto.MessageSummaryDto;
import com.cricketlegend.dto.SendMessageRequest;
import com.cricketlegend.exception.MessageNotFoundException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.mapper.MessageMapper;
import com.cricketlegend.repository.MessageReadCountView;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MessageRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.PlayerSectionRepository;
import com.cricketlegend.repository.SectionRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.MessageService;
import com.cricketlegend.service.support.MessageAudienceResolver;
import com.cricketlegend.service.support.MessagePaging;
import com.cricketlegend.service.support.MessageSearchPattern;
import com.cricketlegend.service.support.ServerClock;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/161-communication.md: the manager side of messages. The controller has asked for the permission; this
 * service narrows reads to the caller's reach (rule 6), checks the audience on send (rule 5) and on delete (rule 7), and
 * resolves recipients through {@link MessageAudienceResolver}. Subject and body are plain text, trimmed (rule 3). A name or
 * message text is never logged, only ids and counts.
 */
@Service
class MessageServiceImpl implements MessageService {

    /** How a section or team audience label begins when stored; the Hub drops the prefix (see {@code MyMessageServiceImpl}). */
    static final String SECTION_PREFIX = "Section: ";
    static final String TEAM_PREFIX = "Team: ";

    static final int MAX_SUBJECT = 120;
    static final int MAX_BODY = 2000;
    static final int MAX_LABEL = 160;
    private static final UUID NO_ID = new UUID(0L, 0L);
    private static final Logger log = LoggerFactory.getLogger(MessageServiceImpl.class);

    private final AccessService accessService;
    private final MessageRepository messageRepository;
    private final MessageRecipientRepository recipientRepository;
    private final MessageAudienceResolver audienceResolver;
    private final MessageMapper mapper;
    private final PersonRepository personRepository;
    private final SectionRepository sectionRepository;
    private final TeamRepository teamRepository;
    private final PlayerProfileRepository playerProfileRepository;
    private final PlayerSectionRepository playerSectionRepository;

    MessageServiceImpl(
            AccessService accessService,
            MessageRepository messageRepository,
            MessageRecipientRepository recipientRepository,
            MessageAudienceResolver audienceResolver,
            MessageMapper mapper,
            PersonRepository personRepository,
            SectionRepository sectionRepository,
            TeamRepository teamRepository,
            PlayerProfileRepository playerProfileRepository,
            PlayerSectionRepository playerSectionRepository) {
        this.accessService = accessService;
        this.messageRepository = messageRepository;
        this.recipientRepository = recipientRepository;
        this.audienceResolver = audienceResolver;
        this.mapper = mapper;
        this.personRepository = personRepository;
        this.sectionRepository = sectionRepository;
        this.teamRepository = teamRepository;
        this.playerProfileRepository = playerProfileRepository;
        this.playerSectionRepository = playerSectionRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MessageSummaryDto> list(
            Authentication authentication, UUID clubId, MessageAudienceType audienceType, String q, Integer page, Integer size) {
        Optional<Set<UUID>> viewReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_VIEW);
        if (q != null && q.strip().length() > MyMessageServiceImpl.MAX_QUERY_LENGTH) {
            throw new ValidationException("q must be at most " + MyMessageServiceImpl.MAX_QUERY_LENGTH + " characters");
        }
        String pattern = MessageSearchPattern.contains(q);
        Page<Message> messages = messageRepository.findPageForManager(
                clubId,
                audienceType != null,
                audienceType == null ? MessageAudienceType.CLUB : audienceType,
                pattern,
                viewReach.isEmpty(),
                reachIds(viewReach),
                MessagePaging.of(page, size));
        UUID caller = accessService.resolveCurrentPersonId(authentication);
        Optional<Set<UUID>> sendReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_SEND);
        List<Message> content = messages.getContent();
        Map<UUID, MessageReadCountView> counts = countsOf(content);
        Map<UUID, String> names = senderNames(content);
        Set<UUID> deletable = deletableIds(content, caller, sendReach);
        return messages.map(m -> toSummary(m, names, counts, deletable));
    }

    @Override
    @Transactional(readOnly = true)
    public MessageDto get(Authentication authentication, UUID clubId, UUID messageId) {
        Message message = findVisible(authentication, clubId, messageId);
        UUID caller = accessService.resolveCurrentPersonId(authentication);
        Optional<Set<UUID>> sendReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_SEND);
        List<Message> single = List.of(message);
        MessageReadCountView counts = countsOf(single).get(message.getId());
        return mapper.toDto(
                message,
                senderNames(single).getOrDefault(message.getSentByPersonId(), ""),
                recipientCountOf(counts),
                readCountOf(counts),
                deletableIds(single, caller, sendReach).contains(message.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MessageRecipientDto> recipients(
            Authentication authentication, UUID clubId, UUID messageId, String status, Integer page, Integer size) {
        String readFilter = parseStatus(status);
        Message message = findVisible(authentication, clubId, messageId);
        return recipientRepository
                .findRecipients(message.getId(), readFilter, MessagePaging.of(page, size))
                .map(r -> mapper.toRecipientDto(r, fullName(r.getFirstName(), r.getLastName())));
    }

    private static String parseStatus(String status) {
        if (status == null || status.isBlank() || "all".equals(status)) {
            return "ALL";
        }
        if ("read".equals(status)) {
            return "READ";
        }
        if ("unread".equals(status)) {
            return "UNREAD";
        }
        throw new ValidationException("status must be all, read or unread");
    }

    @Override
    @Transactional(readOnly = true)
    public MessageAudiencesDto audiences(Authentication authentication, UUID clubId) {
        Optional<Set<UUID>> sendReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_SEND);
        boolean unrestricted = sendReach.isEmpty();
        List<MessageAudienceSectionDto> sections = sectionRepository.findByClubId(clubId).stream()
                .filter(Section::isActive)
                .filter(s -> unrestricted || sendReach.get().contains(s.getId()))
                .sorted(Comparator.comparing(s -> s.getName().toLowerCase(Locale.ROOT)))
                .map(s -> new MessageAudienceSectionDto(s.getId(), s.getName()))
                .toList();
        List<MessageAudienceTeamDto> teams = teamRepository.findByClubId(clubId).stream()
                .filter(Team::isActive)
                .filter(t -> unrestricted || (t.getSectionId() != null && sendReach.get().contains(t.getSectionId())))
                .sorted(Comparator.comparing(t -> t.getName().toLowerCase(Locale.ROOT)))
                .map(t -> new MessageAudienceTeamDto(t.getId(), t.getName(), t.getSectionId()))
                .toList();
        return new MessageAudiencesDto(unrestricted, sections, teams);
    }

    @Override
    @Transactional
    public MessageSummaryDto send(Authentication authentication, UUID clubId, SendMessageRequest request) {
        UUID caller = accessService.resolveCurrentPersonId(authentication);
        if (caller == null) {
            throw new AccessDeniedException("Only a person with a record can send a message");
        }
        String subject = requireText(request.subject(), "Subject", MAX_SUBJECT);
        String body = requireText(request.body(), "Message", MAX_BODY);
        Audience audience = checkAudience(authentication, clubId, request);
        List<UUID> players = audienceResolver.resolve(
                clubId, request.audienceType(), audience.sectionId(), audience.teamId(), audience.playerProfileId());

        Message saved = messageRepository.save(Message.builder()
                .clubId(clubId)
                .audienceType(request.audienceType())
                .sectionId(audience.sectionId())
                .teamId(audience.teamId())
                .playerProfileId(audience.playerProfileId())
                .audienceLabel(audience.label())
                .subject(subject)
                .body(body)
                .sentByPersonId(caller)
                .sentAt(ServerClock.now())
                .build());
        recipientRepository.saveAll(players.stream()
                .map(id -> MessageRecipient.builder().messageId(saved.getId()).playerProfileId(id).build())
                .toList());
        log.info("Message sent: clubId={}, messageId={}, audience={}, recipients={}",
                clubId, saved.getId(), saved.getAudienceType(), players.size());
        String senderName = senderNames(List.of(saved)).getOrDefault(caller, "");
        return mapper.toSummary(saved, senderName, players.size(), 0L, true);
    }

    @Override
    @Transactional
    public void delete(Authentication authentication, UUID clubId, UUID messageId) {
        Message message = findVisible(authentication, clubId, messageId);
        UUID caller = accessService.resolveCurrentPersonId(authentication);
        Optional<Set<UUID>> sendReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_SEND);
        if (!deletableIds(List.of(message), caller, sendReach).contains(message.getId())) {
            throw new AccessDeniedException("Not authorized to delete this message");
        }
        message.setDeletedAt(ServerClock.now());
        message.setDeletedByPersonId(caller);
        messageRepository.save(message);
        log.info("Message deleted: clubId={}, messageId={}", clubId, messageId);
    }

    // ---- reach and delete rules ----

    private Message findVisible(Authentication authentication, UUID clubId, UUID messageId) {
        Optional<Set<UUID>> viewReach = accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_VIEW);
        return messageRepository
                .findVisibleForManager(messageId, clubId, viewReach.isEmpty(), reachIds(viewReach))
                .orElseThrow(MessageNotFoundException::new);
    }

    /** The section ids for the query: never empty (the query requires it); ignored when the caller is unrestricted. */
    private static Set<UUID> reachIds(Optional<Set<UUID>> reach) {
        return reach.filter(ids -> !ids.isEmpty()).orElse(Set.of(NO_ID));
    }

    /**
     * Rule 7: the sender, an unrestricted Send holder, or a Send holder whose accessible set covers the audience (a club
     * message needs the unrestricted grant). Teams and player sections are loaded for the whole page at once.
     */
    private Set<UUID> deletableIds(List<Message> messages, UUID caller, Optional<Set<UUID>> sendReach) {
        Set<UUID> result = new HashSet<>();
        Set<UUID> teamIds = new HashSet<>();
        Set<UUID> playerIds = new HashSet<>();
        for (Message m : messages) {
            if (m.getSentByPersonId().equals(caller) || sendReach.isEmpty()) {
                result.add(m.getId());
            } else if (m.getAudienceType() == MessageAudienceType.TEAM) {
                teamIds.add(m.getTeamId());
            } else if (m.getAudienceType() == MessageAudienceType.PLAYER) {
                playerIds.add(m.getPlayerProfileId());
            }
        }
        if (sendReach.isEmpty()) {
            return result;
        }
        Set<UUID> reach = sendReach.get();
        Map<UUID, UUID> teamSection = new HashMap<>();
        if (!teamIds.isEmpty()) {
            for (Team team : teamRepository.findAllById(teamIds)) {
                teamSection.put(team.getId(), team.getSectionId());
            }
        }
        Map<UUID, Set<UUID>> playerSections = new HashMap<>();
        if (!playerIds.isEmpty()) {
            for (PlayerSection tag : playerSectionRepository.findByPlayerProfileIdIn(playerIds)) {
                playerSections.computeIfAbsent(tag.getPlayerProfileId(), k -> new HashSet<>()).add(tag.getSectionId());
            }
        }
        for (Message m : messages) {
            boolean covered =
                    switch (m.getAudienceType()) {
                        case CLUB -> false;
                        case SECTION -> reach.contains(m.getSectionId());
                        case TEAM -> teamSection.get(m.getTeamId()) != null && reach.contains(teamSection.get(m.getTeamId()));
                        case PLAYER -> playerSections.getOrDefault(m.getPlayerProfileId(), Set.of()).stream().anyMatch(reach::contains);
                    };
            if (covered) {
                result.add(m.getId());
            }
        }
        return result;
    }

    // ---- send: audience checks (rule 5) and the label ----

    private record Audience(UUID sectionId, UUID teamId, UUID playerProfileId, String label) {}

    private Audience checkAudience(Authentication authentication, UUID clubId, SendMessageRequest request) {
        return switch (request.audienceType()) {
            case CLUB -> {
                if (accessService.sectionIdsFor(authentication, clubId, Permission.COMMUNICATION_SEND).isPresent()) {
                    throw new AccessDeniedException("Messaging the whole club needs a club-wide grant");
                }
                yield new Audience(null, null, null, "Whole club");
            }
            case SECTION -> {
                UUID sectionId = require(request.sectionId(), "Choose a section");
                Section section = sectionRepository
                        .findById(sectionId)
                        .filter(s -> clubId.equals(s.getClubId()))
                        .orElseThrow(() -> new NotFoundException("Section not found: " + sectionId));
                accessService.assertCan(authentication, clubId, Permission.COMMUNICATION_SEND, sectionId);
                yield new Audience(sectionId, null, null, label(SECTION_PREFIX, section.getName()));
            }
            case TEAM -> {
                UUID teamId = require(request.teamId(), "Choose a team");
                Team team = teamRepository
                        .findById(teamId)
                        .filter(t -> clubId.equals(t.getClubId()))
                        .orElseThrow(() -> new NotFoundException("Team not found: " + teamId));
                accessService.assertCanAnySection(
                        authentication,
                        clubId,
                        Permission.COMMUNICATION_SEND,
                        team.getSectionId() == null ? List.of() : List.of(team.getSectionId()));
                yield new Audience(null, teamId, null, label(TEAM_PREFIX, team.getName()));
            }
            case PLAYER -> {
                UUID playerId = require(request.playerProfileId(), "Choose a player");
                PlayerProfile profile = playerProfileRepository
                        .findById(playerId)
                        .filter(p -> clubId.equals(p.getClubId()))
                        .orElseThrow(() -> new NotFoundException("Player not found: " + playerId));
                List<UUID> sections = playerSectionRepository.findByPlayerProfileId(playerId).stream()
                        .map(PlayerSection::getSectionId)
                        .toList();
                accessService.assertCanAnySection(authentication, clubId, Permission.COMMUNICATION_SEND, sections);
                yield new Audience(null, null, playerId, label("Player: ", fullName(personRepository.findById(profile.getPersonId()).orElse(null))));
            }
        };
    }

    private static UUID require(UUID id, String message) {
        if (id == null) {
            throw new ValidationException(message);
        }
        return id;
    }

    private static String label(String prefix, String name) {
        String text = prefix + (name == null ? "" : name);
        return text.length() <= MAX_LABEL ? text : text.substring(0, MAX_LABEL);
    }

    /** Rule 3: trimmed, required, within the limit; stored exactly as typed after the trim. */
    private static String requireText(String value, String field, int max) {
        String text = value == null ? "" : value.strip();
        if (text.isEmpty()) {
            throw new ValidationException(field + " is required");
        }
        if (text.length() > max) {
            throw new ValidationException(field + " must be at most " + max + " characters");
        }
        return text;
    }

    // ---- page enrichment (one query each, never per row) ----

    private MessageSummaryDto toSummary(
            Message message, Map<UUID, String> names, Map<UUID, MessageReadCountView> counts, Set<UUID> deletable) {
        MessageReadCountView count = counts.get(message.getId());
        return mapper.toSummary(
                message,
                names.getOrDefault(message.getSentByPersonId(), ""),
                recipientCountOf(count),
                readCountOf(count),
                deletable.contains(message.getId()));
    }

    private Map<UUID, MessageReadCountView> countsOf(Collection<Message> messages) {
        if (messages.isEmpty()) {
            return Map.of();
        }
        return recipientRepository.countByMessageIds(messages.stream().map(Message::getId).toList()).stream()
                .collect(Collectors.toMap(MessageReadCountView::getMessageId, c -> c));
    }

    private Map<UUID, String> senderNames(Collection<Message> messages) {
        Set<UUID> ids = messages.stream().map(Message::getSentByPersonId).collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<UUID, String> names = new HashMap<>();
        for (Person person : personRepository.findAllById(ids)) {
            names.put(person.getId(), fullName(person));
        }
        return names;
    }

    private static String fullName(Person person) {
        if (person == null) {
            return "";
        }
        return fullName(person.getFirstName(), person.getLastName());
    }

    private static String fullName(String firstName, String lastName) {
        String first = firstName == null ? "" : firstName;
        String last = lastName == null ? "" : lastName;
        return (first + " " + last).strip();
    }

    private static long recipientCountOf(MessageReadCountView count) {
        return count == null ? 0L : count.getRecipientCount();
    }

    private static long readCountOf(MessageReadCountView count) {
        return count == null ? 0L : count.getReadCount();
    }
}
