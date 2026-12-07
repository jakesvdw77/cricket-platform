package com.cricketlegend.service.support;

import com.cricketlegend.domain.LinkGrantedVia;
import com.cricketlegend.domain.LinkPreset;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

/**
 * docs/specs/119, slice 4: the one place an {@code INVITED} person link is created, for both the main agent's invitation
 * and the club manager's "invite an email as main agent". An invitation is bound to a verified email, not to an account:
 * it waits (14 days) until someone logs in with that verified email and accepts.
 */
@Component
public class LinkInvitations {

    public static final Duration VALIDITY = Duration.ofDays(14);
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final PersonLinkRepository personLinkRepository;
    private final PersonRepository personRepository;

    public LinkInvitations(PersonLinkRepository personLinkRepository, PersonRepository personRepository) {
        this.personLinkRepository = personLinkRepository;
        this.personRepository = personRepository;
    }

    /** A contact invitation (level {@code CONTACT}, every switch on): the club manager's invite and the earlier callers. */
    public PersonLink create(
            UUID subjectPersonId,
            UUID clubId,
            String rawEmail,
            boolean makeMain,
            LinkGrantedVia via,
            UUID invitedByPersonId,
            String senderEmail) {
        return create(subjectPersonId, clubId, rawEmail, makeMain, via, invitedByPersonId, senderEmail,
                PersonLinkLevel.CONTACT, null);
    }

    /**
     * Saves the invitation. Refuses (400) a malformed address, the sender's own address or the player's own account, a
     * level or preset that do not fit, a hand-over for anything but a contact, and (409) an email that already holds or has
     * been invited to an open link for this player at this club. The switches come from the level's preset (docs/specs/171).
     */
    public PersonLink create(
            UUID subjectPersonId,
            UUID clubId,
            String rawEmail,
            boolean makeMain,
            LinkGrantedVia via,
            UUID invitedByPersonId,
            String senderEmail,
            PersonLinkLevel level,
            LinkPreset requestedPreset) {
        PersonLinkLevel linkLevel = level == null ? PersonLinkLevel.CONTACT : level;
        if (linkLevel == PersonLinkLevel.FOLLOWER) {
            // a follower is invited through createFollower (no club, no preset); this path never makes one
            throw new ValidationException("Invite a follower with a follow invitation instead.");
        }
        if (makeMain && linkLevel != PersonLinkLevel.CONTACT) {
            throw new ValidationException("Only a contact can be handed over to as the main contact.");
        }
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL.matcher(email).matches()) {
            throw new ValidationException("Enter a valid email address.");
        }
        if (senderEmail != null && senderEmail.trim().equalsIgnoreCase(email)) {
            throw new ValidationException("You cannot invite your own email address.");
        }
        Person existing = personRepository.findByEmailIgnoreCase(email).orElse(null);
        if (existing != null) {
            if (existing.getId().equals(subjectPersonId)) {
                throw new ValidationException("A player cannot be their own contact.");
            }
            boolean alreadyLinked = personLinkRepository
                    .findFirstByAccountPersonIdAndSubjectPersonIdAndClubIdAndStatusIn(
                            existing.getId(), subjectPersonId, clubId, List.of(PersonLinkStatus.ACTIVE, PersonLinkStatus.INVITED))
                    .isPresent();
            if (alreadyLinked) {
                throw new ConflictException("That person is already a contact for this player.");
            }
        }
        Instant now = Instant.now();
        boolean alreadyInvited = personLinkRepository
                .findOpenInvitationsBySubjectAndClub(subjectPersonId, clubId, now).stream()
                .anyMatch(l -> email.equalsIgnoreCase(l.getInvitedEmail()));
        if (alreadyInvited) {
            throw new ConflictException("That email has already been invited for this player.");
        }
        LinkPreset preset = LinkPresets.resolve(linkLevel, requestedPreset, subjectAdult(subjectPersonId, linkLevel));
        PersonLink invitation = PersonLink.builder()
                .invitedEmail(email)
                .subjectPersonId(subjectPersonId)
                .clubId(clubId)
                .status(PersonLinkStatus.INVITED)
                .main(false)
                .makeMain(makeMain)
                .grantedVia(via)
                .grantedByPersonId(invitedByPersonId)
                .expiresAt(now.plus(VALIDITY))
                .level(linkLevel)
                .build();
        LinkPresets.apply(invitation, preset);
        return personLinkRepository.save(invitation);
    }

    /** A new follower invitation and, for a share link only, the raw token (shown once; the link holds only its hash). */
    public record FollowerInvite(PersonLink link, String token) {}

    /**
     * docs/specs/171: a follower invitation. With an email it is bound to that verified address like any other invitation; without
     * one it is a single-use share link whose raw token is returned once. Refuses (400) a malformed address, the sender's own
     * address or the player's own account, and (409) an address that already follows, is a contact of this player or has already
     * been invited to follow. The follower holds stats and results only, never main, and is not tied to a club.
     */
    public FollowerInvite createFollower(
            UUID subjectPersonId, String rawEmail, LinkGrantedVia via, UUID invitedByPersonId, String senderEmail) {
        boolean byEmail = rawEmail != null && !rawEmail.isBlank();
        String email = null;
        Instant now = Instant.now();
        if (byEmail) {
            email = rawEmail.trim().toLowerCase(Locale.ROOT);
            if (!EMAIL.matcher(email).matches()) {
                throw new ValidationException("Enter a valid email address.");
            }
            if (senderEmail != null && senderEmail.trim().equalsIgnoreCase(email)) {
                throw new ValidationException("You cannot invite your own email address.");
            }
            Person existing = personRepository.findByEmailIgnoreCase(email).orElse(null);
            if (existing != null) {
                if (existing.getId().equals(subjectPersonId)) {
                    throw new ValidationException("A player cannot follow themselves.");
                }
                boolean connected = !personLinkRepository
                        .findByAccountPersonIdAndSubjectPersonIdAndStatusIn(
                                existing.getId(), subjectPersonId, List.of(PersonLinkStatus.ACTIVE, PersonLinkStatus.INVITED))
                        .isEmpty();
                if (connected) {
                    throw new ConflictException("That person is already connected to this player.");
                }
            }
            String finalEmail = email;
            boolean alreadyInvited = personLinkRepository
                    .findBySubjectPersonIdAndLevelAndStatusInOrderByCreatedAt(
                            subjectPersonId, PersonLinkLevel.FOLLOWER, List.of(PersonLinkStatus.INVITED))
                    .stream()
                    .filter(l -> l.getExpiresAt() == null || l.getExpiresAt().isAfter(now))
                    .anyMatch(l -> finalEmail.equalsIgnoreCase(l.getInvitedEmail()));
            if (alreadyInvited) {
                throw new ConflictException("That email has already been invited to follow this player.");
            }
        }
        String token = byEmail ? null : FollowInviteTokens.generate();
        PersonLink invitation = PersonLink.builder()
                .invitedEmail(email)
                .inviteTokenHash(token == null ? null : FollowInviteTokens.hash(token))
                .subjectPersonId(subjectPersonId)
                .clubId(null)
                .status(PersonLinkStatus.INVITED)
                .main(false)
                .makeMain(false)
                .grantedVia(via)
                .grantedByPersonId(invitedByPersonId)
                .expiresAt(now.plus(VALIDITY))
                .level(PersonLinkLevel.FOLLOWER)
                .build();
        LinkPresets.applyFollower(invitation);
        return new FollowerInvite(personLinkRepository.save(invitation), token);
    }

    /**
     * docs/specs/171: the one place a follower invitation (by email or by share link) becomes an ACTIVE follow for the caller.
     * Refuses (400) the player's own record and (409) anyone already connected to this player (a contact, the player's own
     * login or a follower). The share-link hash is cleared so the link can never be used again.
     */
    public void activateFollower(PersonLink link, Person caller) {
        refuseSelfFollow(link, caller);
        boolean connected = !personLinkRepository
                .findByAccountPersonIdAndSubjectPersonIdAndStatusIn(
                        caller.getId(), link.getSubjectPersonId(), List.of(PersonLinkStatus.ACTIVE))
                .isEmpty();
        if (connected) {
            throw new ConflictException("You are already connected to this player.");
        }
        link.setAccountPersonId(caller.getId());
        link.setStatus(PersonLinkStatus.ACTIVE);
        link.setMain(false);
        link.setMakeMain(false);
        link.setDecidedAt(Instant.now());
        link.setInviteTokenHash(null);
        try {
            personLinkRepository.saveAndFlush(link);
        } catch (DataIntegrityViolationException e) {
            throw new ConflictException("You are already connected to this player.");
        }
    }

    /** 400 when the caller is the player the follower link is about (also checked on decline: ck_person_link_not_self). */
    public void refuseSelfFollow(PersonLink link, Person caller) {
        if (link.getSubjectPersonId().equals(caller.getId())) {
            throw new ValidationException("A player cannot follow themselves.");
        }
    }

    /** Only a PLAYER link needs the player's age (to pick the junior or adult preset). */
    private boolean subjectAdult(UUID subjectPersonId, PersonLinkLevel level) {
        if (level != PersonLinkLevel.PLAYER) {
            return true;
        }
        return personRepository.findById(subjectPersonId).map(p -> LinkPresets.adult(p.getDateOfBirth())).orElse(true);
    }
}
