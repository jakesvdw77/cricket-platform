package com.cricketlegend.service.impl;

import com.cricketlegend.domain.LinkGrantedVia;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.dto.FollowInviteCreatedDto;
import com.cricketlegend.dto.FollowInvitePreviewDto;
import com.cricketlegend.dto.FollowInviteRequest;
import com.cricketlegend.dto.FollowingClubDto;
import com.cricketlegend.dto.FollowingPlayerDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.service.AgentInvitationEmailService;
import com.cricketlegend.service.FollowInvitationService;
import com.cricketlegend.service.support.FollowInviteTokens;
import com.cricketlegend.service.support.FollowedClubs;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.LinkAttemptLimiter;
import com.cricketlegend.service.support.LinkInvitations;
import com.cricketlegend.service.support.LinkInvitations.FollowerInvite;
import com.cricketlegend.service.support.MaskedEmail;
import com.cricketlegend.service.support.MyPlayerAccess;
import com.cricketlegend.service.support.VerifiedEmail;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class FollowInvitationServiceImpl implements FollowInvitationService {

    private static final Logger log = LoggerFactory.getLogger(FollowInvitationServiceImpl.class);

    private final MyPlayerAccess myPlayerAccess;
    private final PersonRepository personRepository;
    private final PersonLinkRepository personLinkRepository;
    private final FollowedClubs followedClubs;
    private final LinkInvitations linkInvitations;
    private final LinkAttemptLimiter limiter;
    private final AgentInvitationEmailService emailService;
    private final String frontendBaseUrl;

    FollowInvitationServiceImpl(
            MyPlayerAccess myPlayerAccess,
            PersonRepository personRepository,
            PersonLinkRepository personLinkRepository,
            FollowedClubs followedClubs,
            LinkInvitations linkInvitations,
            LinkAttemptLimiter limiter,
            AgentInvitationEmailService emailService,
            @Value("${app.frontend.base-url}") String frontendBaseUrl) {
        this.myPlayerAccess = myPlayerAccess;
        this.personRepository = personRepository;
        this.personLinkRepository = personLinkRepository;
        this.followedClubs = followedClubs;
        this.linkInvitations = linkInvitations;
        this.limiter = limiter;
        this.emailService = emailService;
        this.frontendBaseUrl = frontendBaseUrl;
    }

    @Override
    @Transactional
    public FollowInviteCreatedDto invite(Authentication authentication, Jwt jwt, String playerKey, FollowInviteRequest request) {
        String callerEmail = VerifiedEmail.require(jwt);
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        // the same people who may invite a contact: the main contact or the adult player, never a second contact or a player's own login
        if (!held.canManageAgents()) {
            log.warn("Follow invitation refused: account={} club={} reason=not-main", held.caller().getId(), held.profile().getClubId());
            throw new AccessDeniedException("Only the main contact can invite a follower.");
        }
        limiter.countInvite(held.caller().getId());
        FollowerInvite made = linkInvitations.createFollower(
                held.subject().getId(),
                request == null ? null : request.email(),
                LinkGrantedVia.AGENT_INVITE,
                held.caller().getId(),
                callerEmail);
        PersonLink link = made.link();
        boolean byEmail = link.getInvitedEmail() != null;
        log.info("Follower invited: actor={} link={} subject={} via={}",
                held.caller().getId(), link.getId(), held.subject().getId(), byEmail ? "email" : "share-link");
        if (byEmail) {
            emailService.sendAfterCommit(link.getId());
        }
        return new FollowInviteCreatedDto(
                link.getId(),
                byEmail ? MaskedEmail.mask(link.getInvitedEmail()) : null,
                link.getExpiresAt(),
                made.token(),
                made.token() == null ? null : shareUrl(made.token()));
    }

    @Override
    @Transactional(readOnly = true)
    public FollowInvitePreviewDto preview(Authentication authentication, String token) {
        PersonLink link = openInvitation(token, false);
        Person subject = personRepository.findById(link.getSubjectPersonId()).orElseThrow(FollowInvitationServiceImpl::notFound);
        return new FollowInvitePreviewDto(
                subject.getFirstName(),
                clubs(link.getSubjectPersonId()).stream().map(FollowingClubDto::name).toList());
    }

    @Override
    @Transactional
    public FollowingPlayerDto accept(Authentication authentication, Jwt jwt, String token) {
        VerifiedEmail.require(jwt);
        Person caller = caller(authentication);
        PersonLink link = openInvitation(token, true);
        linkInvitations.activateFollower(link, caller);
        log.info("Follower invitation accepted: actor={} link={} subject={} via=share-link",
                caller.getId(), link.getId(), link.getSubjectPersonId());
        Person subject = personRepository.findById(link.getSubjectPersonId()).orElseThrow(FollowInvitationServiceImpl::notFound);
        return new FollowingPlayerDto(link.getId(), subject.getFirstName(), subject.getLastName(), clubs(subject.getId()));
    }

    @Override
    @Transactional
    public void decline(Authentication authentication, Jwt jwt, String token) {
        VerifiedEmail.require(jwt);
        Person caller = caller(authentication);
        PersonLink link = openInvitation(token, true);
        linkInvitations.refuseSelfFollow(link, caller);
        // the declining account is recorded because a link row must name an account, an email or a token (ck_person_link_target)
        link.setAccountPersonId(caller.getId());
        link.setStatus(PersonLinkStatus.DECLINED);
        link.setDecidedAt(Instant.now());
        link.setInviteTokenHash(null);
        personLinkRepository.save(link);
        log.info("Follower invitation declined: actor={} link={} subject={} via=share-link",
                caller.getId(), link.getId(), link.getSubjectPersonId());
    }

    private Person caller(Authentication authentication) {
        Person caller = personRepository.findByKeycloakUserId(authentication.getName()).orElseThrow(FollowInvitationServiceImpl::notFound);
        if (caller.getStatus() == PersonStatus.SUSPENDED) {
            throw new AccessDeniedException("This account is disabled.");
        }
        return caller;
    }

    /** The unused, unexpired follower share link for this token, or one identical 404 (unknown, used, expired, cancelled, declined). */
    private PersonLink openInvitation(String token, boolean forUpdate) {
        String hash = FollowInviteTokens.hash(token);
        // accept and decline take a row lock so a concurrent second use waits, then finds the hash cleared (the same 404)
        return (forUpdate ? personLinkRepository.findByInviteTokenHashForUpdate(hash) : personLinkRepository.findByInviteTokenHash(hash))
                .filter(l -> l.getLevel() == PersonLinkLevel.FOLLOWER
                        && l.getStatus() == PersonLinkStatus.INVITED
                        && (l.getExpiresAt() == null || l.getExpiresAt().isAfter(Instant.now())))
                .orElseThrow(FollowInvitationServiceImpl::notFound);
    }

    /** The clubs the player is currently registered at (active, not rejected), by name. */
    private List<FollowingClubDto> clubs(UUID subjectPersonId) {
        return followedClubs.forPlayers(Set.of(subjectPersonId)).getOrDefault(subjectPersonId, List.of());
    }

    private String shareUrl(String token) {
        String base = frontendBaseUrl.endsWith("/") ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1) : frontendBaseUrl;
        return base + "/follow/" + token;
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Not found");
    }
}
