package com.cricketlegend.support;

import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.MessageRecipient;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MessageRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * docs/specs/161-communication.md integration fixtures: message and recipient rows written straight through the
 * repositories (no service), and removed again by club because the tests are deliberately not {@code @Transactional}.
 */
public final class MessageFixtures {

    private final MessageRepository messages;
    private final MessageRecipientRepository recipients;
    private final JdbcTemplate jdbc;
    private final List<UUID> clubIds = new ArrayList<>();

    public MessageFixtures(MessageRepository messages, MessageRecipientRepository recipients, JdbcTemplate jdbc) {
        this.messages = messages;
        this.recipients = recipients;
        this.jdbc = jdbc;
    }

    public void track(UUID clubId) {
        clubIds.add(clubId);
    }

    /** A stored message; exactly the ids the audience type needs should be non-null. */
    public Message message(UUID clubId, MessageAudienceType type, UUID sectionId, UUID teamId, UUID playerId,
            UUID senderPersonId, String subject, String body, Instant sentAt) {
        track(clubId);
        String label = switch (type) {
            case CLUB -> "Whole club";
            case SECTION -> "Section: Test";
            case TEAM -> "Team: Test";
            case PLAYER -> "Player: Test";
        };
        return messages.save(Message.builder().clubId(clubId).audienceType(type).sectionId(sectionId).teamId(teamId)
                .playerProfileId(playerId).audienceLabel(label).subject(subject).body(body).sentByPersonId(senderPersonId)
                .sentAt(sentAt).build());
    }

    public Message clubMessage(UUID clubId, UUID sender, String subject, Instant sentAt) {
        return message(clubId, MessageAudienceType.CLUB, null, null, null, sender, subject, "Body of " + subject, sentAt);
    }

    public MessageRecipient recipient(Message message, UUID playerProfileId, Instant readAt) {
        return recipients.save(MessageRecipient.builder().messageId(message.getId()).playerProfileId(playerProfileId).readAt(readAt).build());
    }

    public Message withLabel(Message message, String audienceLabel) {
        message.setAudienceLabel(audienceLabel);
        return messages.save(message);
    }

    public void softDelete(Message message, UUID byPerson) {
        message.setDeletedAt(Instant.now());
        message.setDeletedByPersonId(byPerson);
        messages.save(message);
    }

    public long messageCount(UUID clubId) {
        Long count = jdbc.queryForObject("select count(*) from message where club_id = ?", Long.class, clubId);
        return count == null ? 0 : count;
    }

    public void cleanUp() {
        for (UUID id : clubIds) {
            jdbc.update("delete from message_recipient where message_id in (select id from message where club_id = ?)", id);
            jdbc.update("delete from message where club_id = ?", id);
        }
        clubIds.clear();
    }
}
