package com.cricketlegend.service.impl;

import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.dto.LinkSwitchesDto;
import com.cricketlegend.dto.UpdateSwitchesRequest;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.mapper.MyPlayerMapper;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.service.ContactSwitchesService;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MyPlayerAccess;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContactSwitchesServiceImpl implements ContactSwitchesService {

    private static final Logger log = LoggerFactory.getLogger(ContactSwitchesServiceImpl.class);

    private final MyPlayerAccess myPlayerAccess;
    private final PersonLinkRepository personLinkRepository;

    public ContactSwitchesServiceImpl(MyPlayerAccess myPlayerAccess, PersonLinkRepository personLinkRepository) {
        this.myPlayerAccess = myPlayerAccess;
        this.personLinkRepository = personLinkRepository;
    }

    @Override
    @Transactional
    public LinkSwitchesDto update(Authentication authentication, String playerKey, UUID linkId, UpdateSwitchesRequest request) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        if (!held.canManageAgents()) {
            log.warn("Switches change refused: account={} club={} reason=not-main", held.caller().getId(), held.profile().getClubId());
            throw new AccessDeniedException("Only the main contact can change what another contact may do.");
        }
        PersonLink link = personLinkRepository.findById(linkId)
                .filter(l -> l.getSubjectPersonId().equals(held.subject().getId())
                        && held.profile().getClubId().equals(l.getClubId())
                        && (l.getStatus() == PersonLinkStatus.ACTIVE || l.getStatus() == PersonLinkStatus.INVITED))
                .orElseThrow(() -> new NotFoundException("Not found"));
        if (link.isMain() || link.isMakeMain()) {
            throw new ConflictException("The main contact is never limited by a switch.");
        }
        if (link.getLevel() == PersonLinkLevel.FOLLOWER) {
            throw new ConflictException("A follower sees stats and results only.");
        }
        link.setCanStatsResults(request.statsResults());
        link.setCanSchedule(request.schedule());
        link.setCanAvailability(request.availability());
        link.setCanUpdates(request.updates());
        link.setCanEditProfile(request.editProfile());
        personLinkRepository.save(link);
        log.info("Switches changed: actor={} link={} subject={} club={} level={} statsResults={} schedule={} availability={} updates={} editProfile={}",
                held.caller().getId(), link.getId(), link.getSubjectPersonId(), link.getClubId(), link.getLevel(),
                request.statsResults(), request.schedule(), request.availability(), request.updates(), request.editProfile());
        return MyPlayerMapper.switches(link);
    }

    @Override
    @Transactional
    public void remove(Authentication authentication, String playerKey, UUID linkId) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        if (!held.canManageAgents()) {
            log.warn("Contact removal refused: account={} club={} reason=not-main", held.caller().getId(), held.profile().getClubId());
            throw new AccessDeniedException("Only the main contact can remove another contact.");
        }
        PersonLink link = personLinkRepository.findById(linkId)
                .filter(l -> l.getSubjectPersonId().equals(held.subject().getId())
                        && held.profile().getClubId().equals(l.getClubId())
                        && l.getStatus() == PersonLinkStatus.ACTIVE
                        && (l.getLevel() == PersonLinkLevel.CONTACT || l.getLevel() == PersonLinkLevel.PLAYER
                                || l.getLevel() == PersonLinkLevel.FOLLOWER))
                .orElseThrow(() -> new NotFoundException("Not found"));
        if (link.getLevel() == PersonLinkLevel.FOLLOWER) {
            throw new ConflictException("A follower is removed from the followers list.");
        }
        if (link.isMain()) {
            throw new ConflictException("This is the main contact. Hand over to another contact first.");
        }
        if (held.caller().getId().equals(link.getAccountPersonId())) {
            throw new ConflictException("This is your own link. Use Leave instead.");
        }
        link.setStatus(PersonLinkStatus.REVOKED);
        link.setRevokedAt(Instant.now());
        link.setRevokedByPersonId(held.caller().getId());
        personLinkRepository.save(link);
        log.info("Contact removed: actor={} link={} subject={} club={} level={}",
                held.caller().getId(), link.getId(), link.getSubjectPersonId(), link.getClubId(), link.getLevel());
    }
}
