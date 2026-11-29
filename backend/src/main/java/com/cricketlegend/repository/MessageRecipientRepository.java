package com.cricketlegend.repository;

import com.cricketlegend.domain.MessageRecipient;
import com.cricketlegend.domain.MessageRecipientId;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * docs/specs/161-communication.md. A deleted message is excluded from every read here (rule 9). No query runs per row:
 * the read-by counts for a page come from one grouped query.
 */
public interface MessageRecipientRepository extends JpaRepository<MessageRecipient, MessageRecipientId> {

    /** Recipients and readers of each message among {@code messageIds}, in one grouped query (the "Read by N of M" line). */
    @Query("""
            select r.messageId as messageId, count(r) as recipientCount, count(r.readAt) as readCount
            from MessageRecipient r
            where r.messageId in :messageIds
            group by r.messageId
            """)
    List<MessageReadCountView> countByMessageIds(@Param("messageIds") Collection<UUID> messageIds);

    /** One page of a player's inbox, newest first; {@code unreadOnly} keeps only the messages not yet read. */
    @Query(value = """
            select m.id as id, m.subject as subject, m.body as body, m.audienceType as audienceType,
                   m.audienceLabel as audienceLabel, m.sentAt as sentAt, r.readAt as readAt
            from MessageRecipient r, Message m
            where m.id = r.messageId and r.playerProfileId = :playerId and m.deletedAt is null
              and (:unreadOnly = false or r.readAt is null)
            order by m.sentAt desc, m.id
            """,
            countQuery = """
            select count(r) from MessageRecipient r, Message m
            where m.id = r.messageId and r.playerProfileId = :playerId and m.deletedAt is null
              and (:unreadOnly = false or r.readAt is null)
            """)
    Page<MyMessageView> findInbox(
            @Param("playerId") UUID playerId, @Param("unreadOnly") boolean unreadOnly, Pageable pageable);

    /** Unread, undeleted messages of one player. */
    @Query("""
            select count(r) from MessageRecipient r, Message m
            where m.id = r.messageId and r.playerProfileId = :playerId and m.deletedAt is null and r.readAt is null
            """)
    long countUnread(@Param("playerId") UUID playerId);

    /** Whether the player is a recipient of an undeleted message (the 404 check for "read"). */
    @Query("""
            select count(r) > 0 from MessageRecipient r, Message m
            where m.id = r.messageId and m.id = :messageId and r.playerProfileId = :playerId and m.deletedAt is null
            """)
    boolean existsActive(@Param("messageId") UUID messageId, @Param("playerId") UUID playerId);

    /** Sets {@code readAt} when it is null (first open wins); returns the rows changed (0 or 1). */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update MessageRecipient r set r.readAt = :now
            where r.messageId = :messageId and r.playerProfileId = :playerId and r.readAt is null
            """)
    int markRead(@Param("messageId") UUID messageId, @Param("playerId") UUID playerId, @Param("now") Instant now);

    /** Marks every unread, undeleted message of the player read; returns how many. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update MessageRecipient r set r.readAt = :now
            where r.playerProfileId = :playerId and r.readAt is null
              and r.messageId in (select m.id from Message m where m.deletedAt is null)
            """)
    int markAllRead(@Param("playerId") UUID playerId, @Param("now") Instant now);
}
