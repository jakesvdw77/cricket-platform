package com.cricketlegend.repository;

import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Touched only by the link services (docs/specs/119). */
public interface PersonLinkRepository extends JpaRepository<PersonLink, UUID> {

    /** The caller's ACTIVE links among the given subjects (any club): used to hide players already held. */
    @Query("""
            select l from PersonLink l
            where l.accountPersonId = :accountPersonId and l.status = :status
              and l.subjectPersonId in :subjectPersonIds
              and l.level <> com.cricketlegend.domain.PersonLinkLevel.FOLLOWER
            """)
    List<PersonLink> findByAccountAndSubjects(
            @Param("accountPersonId") UUID accountPersonId,
            @Param("status") PersonLinkStatus status,
            @Param("subjectPersonIds") Collection<UUID> subjectPersonIds);

    /** The ACTIVE main-agent links of the given subjects (any club). */
    @Query("""
            select l from PersonLink l
            where l.main = true and l.status = com.cricketlegend.domain.PersonLinkStatus.ACTIVE
              and l.subjectPersonId in :subjectPersonIds
              and l.level <> com.cricketlegend.domain.PersonLinkLevel.FOLLOWER
            """)
    List<PersonLink> findActiveMains(@Param("subjectPersonIds") Collection<UUID> subjectPersonIds);

    /** The ACTIVE links for one player at one club (any agent, main first is the caller's job). */
    @Query("""
            select l from PersonLink l
            where l.subjectPersonId = :subjectPersonId and l.clubId = :clubId
              and l.status = com.cricketlegend.domain.PersonLinkStatus.ACTIVE
              and l.level <> com.cricketlegend.domain.PersonLinkLevel.FOLLOWER
            """)
    List<PersonLink> findActiveBySubjectAndClub(
            @Param("subjectPersonId") UUID subjectPersonId, @Param("clubId") UUID clubId);

    /** The ACTIVE links of the given players at one club, in one query (docs/specs/119 Player accounts page). */
    @Query("""
            select l from PersonLink l
            where l.subjectPersonId in :subjectPersonIds and l.clubId = :clubId
              and l.status = com.cricketlegend.domain.PersonLinkStatus.ACTIVE
              and l.level <> com.cricketlegend.domain.PersonLinkLevel.FOLLOWER
            """)
    List<PersonLink> findActiveBySubjectsAndClub(
            @Param("subjectPersonIds") Collection<UUID> subjectPersonIds, @Param("clubId") UUID clubId);

    /** The account's INVITED or ACTIVE link to this player at this club, if any (the open-link unique index). */
    Optional<PersonLink> findFirstByAccountPersonIdAndSubjectPersonIdAndClubIdAndStatusIn(
            UUID accountPersonId, UUID subjectPersonId, UUID clubId, Collection<PersonLinkStatus> statuses);

    /**
     * The account's links in one status (docs/specs/119 My players: the ACTIVE ones), never a FOLLOWER link: a follower is
     * not a held player (docs/specs/171).
     */
    @Query("""
            select l from PersonLink l
            where l.accountPersonId = :accountPersonId and l.status = :status
              and l.level <> com.cricketlegend.domain.PersonLinkLevel.FOLLOWER
            """)
    List<PersonLink> findByAccountPersonIdAndStatus(
            @Param("accountPersonId") UUID accountPersonId, @Param("status") PersonLinkStatus status);

    /** Invitations (INVITED, not expired) waiting for this verified email, oldest first (docs/specs/119, slice 4). */
    @Query("""
            select l from PersonLink l
            where l.status = com.cricketlegend.domain.PersonLinkStatus.INVITED
              and lower(l.invitedEmail) = lower(:email)
              and (l.expiresAt is null or l.expiresAt > :now)
            order by l.createdAt
            """)
    List<PersonLink> findOpenInvitationsForEmail(
            @Param("email") String email, @Param("now") java.time.Instant now);

    /** Invitations (INVITED, not expired) already sent for one player at one club. */
    @Query("""
            select l from PersonLink l
            where l.subjectPersonId = :subjectPersonId and l.clubId = :clubId
              and l.status = com.cricketlegend.domain.PersonLinkStatus.INVITED
              and (l.expiresAt is null or l.expiresAt > :now)
            order by l.createdAt
            """)
    List<PersonLink> findOpenInvitationsBySubjectAndClub(
            @Param("subjectPersonId") UUID subjectPersonId,
            @Param("clubId") UUID clubId,
            @Param("now") java.time.Instant now);

    /** Invitations (INVITED, not expired) waiting for this email, counted for the chooser card. */
    @Query("""
            select count(l) from PersonLink l
            where l.status = com.cricketlegend.domain.PersonLinkStatus.INVITED
              and lower(l.invitedEmail) = lower(:email)
              and (l.expiresAt is null or l.expiresAt > :now)
            """)
    long countOpenInvitationsForEmail(@Param("email") String email, @Param("now") java.time.Instant now);

    // ---- docs/specs/171: followers (level FOLLOWER, no club) ----

    /** The follower link a share-link token opens (by the SHA-256 hex of the token), whatever its status. */
    Optional<PersonLink> findByInviteTokenHash(String inviteTokenHash);

    /**
     * The same link with a row lock held to the end of the transaction, so two concurrent accepts or declines of one share link
     * are serialised and the second sees the link already used (strictly single use).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from PersonLink l where l.inviteTokenHash = :hash")
    Optional<PersonLink> findByInviteTokenHashForUpdate(@Param("hash") String hash);

    /** The account's FOLLOWER links in one status (the Following list). */
    List<PersonLink> findByAccountPersonIdAndLevelAndStatus(
            UUID accountPersonId, PersonLinkLevel level, PersonLinkStatus status);

    long countByAccountPersonIdAndLevelAndStatus(UUID accountPersonId, PersonLinkLevel level, PersonLinkStatus status);

    /** Every link of one account to one player, any club and level, in the given statuses. */
    List<PersonLink> findByAccountPersonIdAndSubjectPersonIdAndStatusIn(
            UUID accountPersonId, UUID subjectPersonId, Collection<PersonLinkStatus> statuses);

    /** A player's FOLLOWER links in the given statuses (active followers and unused invitations). */
    List<PersonLink> findBySubjectPersonIdAndLevelAndStatusInOrderByCreatedAt(
            UUID subjectPersonId, PersonLinkLevel level, Collection<PersonLinkStatus> statuses);
}
