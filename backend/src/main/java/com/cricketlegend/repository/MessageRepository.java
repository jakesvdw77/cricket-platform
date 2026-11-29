package com.cricketlegend.repository;

import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.MessageAudienceType;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * docs/specs/161-communication.md. Every list is a page with a real LIMIT and OFFSET, newest first then id; a deleted
 * message is never returned. The manager reach (rule 6) is one predicate, {@link #VISIBLE}, shared by the list and the
 * single read so they cannot drift: a club message, or a message whose section, team's section or player's section is
 * in the caller's accessible set (or the caller is unrestricted).
 */
public interface MessageRepository extends JpaRepository<Message, UUID> {

    /**
     * Rule 6. {@code :sectionIds} must be non-empty (callers pass a single unmatchable id when there is none) and is
     * ignored when {@code :unrestricted} is true.
     */
    String VISIBLE = """
            (:unrestricted = true
              or m.audienceType = com.cricketlegend.domain.MessageAudienceType.CLUB
              or m.sectionId in :sectionIds
              or exists (select 1 from Team t where t.id = m.teamId and t.sectionId in :sectionIds)
              or exists (select 1 from PlayerSection ps
                         where ps.playerProfileId = m.playerProfileId and ps.sectionId in :sectionIds))
            """;

    /**
     * One page of the manager list. {@code filterType} false ignores {@code audienceType}; {@code pattern} is a
     * lower-case {@code %text%} on the subject ({@code !} escapes) (or {@code %} for no search).
     */
    @Query(value = """
            select m from Message m
            where m.clubId = :clubId and m.deletedAt is null
              and (:filterType = false or m.audienceType = :audienceType)
              and lower(m.subject) like :pattern escape '!'
              and """ + VISIBLE + """
            order by m.sentAt desc, m.id
            """,
            countQuery = """
            select count(m) from Message m
            where m.clubId = :clubId and m.deletedAt is null
              and (:filterType = false or m.audienceType = :audienceType)
              and lower(m.subject) like :pattern escape '!'
              and """ + VISIBLE)
    Page<Message> findPageForManager(
            @Param("clubId") UUID clubId,
            @Param("filterType") boolean filterType,
            @Param("audienceType") MessageAudienceType audienceType,
            @Param("pattern") String pattern,
            @Param("unrestricted") boolean unrestricted,
            @Param("sectionIds") Collection<UUID> sectionIds,
            Pageable pageable);

    /** One undeleted message of the club inside the caller's reach, else empty (404 for the caller). */
    @Query("""
            select m from Message m
            where m.id = :messageId and m.clubId = :clubId and m.deletedAt is null
              and """ + VISIBLE)
    Optional<Message> findVisibleForManager(
            @Param("messageId") UUID messageId,
            @Param("clubId") UUID clubId,
            @Param("unrestricted") boolean unrestricted,
            @Param("sectionIds") Collection<UUID> sectionIds);
}
