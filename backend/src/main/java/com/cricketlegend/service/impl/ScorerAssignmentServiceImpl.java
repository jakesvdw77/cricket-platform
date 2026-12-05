package com.cricketlegend.service.impl;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.dto.AddScorerRequest;
import com.cricketlegend.dto.AddScorerResultDto;
import com.cricketlegend.dto.ScorerAssignmentDto;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.mapper.ScorerAssignmentMapper;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.service.KeycloakProvisioningService;
import com.cricketlegend.service.PersonService;
import com.cricketlegend.service.ScorerAssignmentService;
import com.cricketlegend.service.ScorerEmailService;
import com.cricketlegend.service.support.InvitationLimiter;
import com.cricketlegend.service.support.ScorerAccess;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/165-scorer-role.md rules 1, 8, 9 and 11. One small private method per rule so the unit tests map one to one.
 * Assign and remove each log one INFO line with ids only (never a name or an email).
 */
@Service
public class ScorerAssignmentServiceImpl implements ScorerAssignmentService {

    private static final Logger log = LoggerFactory.getLogger(ScorerAssignmentServiceImpl.class);

    private final AccessService accessService;
    private final ScorerAssignmentRepository assignmentRepository;
    private final ScorerAssignmentMapper mapper;
    private final MatchRepository matchRepository;
    private final PersonRepository personRepository;
    private final PersonService personService;
    private final KeycloakProvisioningService keycloakProvisioningService;
    private final ScorerEmailService emailService;
    private final InvitationLimiter invitationLimiter;
    private final ScorerAccess scorerAccess;

    public ScorerAssignmentServiceImpl(
            AccessService accessService,
            ScorerAssignmentRepository assignmentRepository,
            ScorerAssignmentMapper mapper,
            MatchRepository matchRepository,
            PersonRepository personRepository,
            PersonService personService,
            KeycloakProvisioningService keycloakProvisioningService,
            ScorerEmailService emailService,
            InvitationLimiter invitationLimiter,
            ScorerAccess scorerAccess) {
        this.accessService = accessService;
        this.assignmentRepository = assignmentRepository;
        this.mapper = mapper;
        this.matchRepository = matchRepository;
        this.personRepository = personRepository;
        this.personService = personService;
        this.keycloakProvisioningService = keycloakProvisioningService;
        this.emailService = emailService;
        this.invitationLimiter = invitationLimiter;
        this.scorerAccess = scorerAccess;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ScorerAssignmentDto> list(Authentication authentication, UUID clubId, UUID matchId) {
        Match match = matchInClub(clubId, matchId);
        assertCanEither(authentication, clubId, match, Permission.SELECTION_VIEW, Permission.MATCHES_VIEW);
        UUID me = accessService.resolveCurrentPersonId(authentication);
        return toDtos(assignmentRepository.findByMatchId(matchId), me);
    }

    @Override
    @Transactional
    public AddScorerResultDto add(Authentication authentication, UUID clubId, UUID matchId, AddScorerRequest request) {
        Match match = matchInClub(clubId, matchId);
        assertCanEither(authentication, clubId, match, Permission.SELECTION_MANAGE, Permission.MATCHES_EDIT); // rule 8
        invitationLimiter.assertWithinLimit(clubId); // rule 9, the one shared counter

        String email = request.email().trim().toLowerCase();
        Person person = personService.findOrCreatePerson(request.firstName().trim(), request.lastName().trim(), email, null);
        assertEligible(person, matchId); // rules 1 and 9

        boolean accountExisted = person.getKeycloakUserId() != null || person.getKeycloakProvisionedAt() != null;
        UUID me = accessService.resolveCurrentPersonId(authentication);
        ScorerAssignment assignment = assignmentRepository.save(ScorerAssignment.builder()
                .clubId(clubId)
                .matchId(matchId)
                .personId(person.getId())
                .grantedByPersonId(me)
                .build());

        boolean invitationSent = false;
        boolean invitationFailed = false;
        if (accountExisted) {
            emailService.sendAfterCommit(assignment.getId()); // never throws; the assignment stands either way
        } else {
            try {
                keycloakProvisioningService.provisionAccount(person);
                person.setKeycloakProvisionedAt(Instant.now());
                personRepository.save(person);
                assignment.setInvitationSentAt(Instant.now());
                assignmentRepository.save(assignment);
                invitationSent = true;
            } catch (KeycloakProvisioningException e) {
                // the posture docs/specs/016 set: the assignment is kept, the failure is logged and shown
                invitationFailed = true;
                log.error("Keycloak provisioning failed for person {} (scorer assignment {}, club {}): {}",
                        person.getId(), assignment.getId(), clubId, e.getMessage(), e);
            }
        }
        log.info("Scorer assigned: assignment={} person={} match={} club={} by={}",
                assignment.getId(), person.getId(), matchId, clubId, me);
        return new AddScorerResultDto(toDtos(List.of(assignment), me).get(0), accountExisted, invitationSent, invitationFailed);
    }

    @Override
    @Transactional
    public void remove(Authentication authentication, UUID clubId, UUID assignmentId) {
        ScorerAssignment assignment = assignmentRepository.findById(assignmentId)
                .filter(a -> clubId.equals(a.getClubId()))
                .orElseThrow(() -> new NotFoundException("Scorer not found: " + assignmentId));
        Match match = matchInClub(clubId, assignment.getMatchId());
        assertCanEither(authentication, clubId, match, Permission.SELECTION_MANAGE, Permission.MATCHES_EDIT);
        UUID me = accessService.resolveCurrentPersonId(authentication);
        if (assignment.getPersonId().equals(me)) {
            throw new ConflictException("Your own assignment cannot be removed"); // rule 8
        }
        assignmentRepository.delete(assignment);
        log.info("Scorer removed: assignment={} person={} match={} club={} by={}",
                assignmentId, assignment.getPersonId(), assignment.getMatchId(), clubId, me);
    }

    // ------------------------------------------------------------------ rules

    /** A match of this club (404 otherwise, so another club's id is never revealed). */
    private Match matchInClub(UUID clubId, UUID matchId) {
        return matchRepository.findById(matchId)
                .filter(m -> clubId.equals(m.getClubId()))
                .orElseThrow(() -> new NotFoundException("Match not found: " + matchId));
    }

    /**
     * Rule 8: the caller holds {@code first} or {@code second} through the section of EITHER of the match's teams (spec 035:
     * no reach is 403). A match with no section of this club's own is reachable only club-wide.
     */
    private void assertCanEither(Authentication authentication, UUID clubId, Match match, Permission first, Permission second) {
        Set<UUID> sections = accessService.resolveMatchSectionIds(clubId, match.getHomeTeamId(), match.getAwayTeamId());
        try {
            accessService.assertCanAnySection(authentication, clubId, first, sections);
        } catch (AccessDeniedException e) {
            accessService.assertCanAnySection(authentication, clubId, second, sections);
        }
    }

    /** Rules 1 and 9: not suspended, not already assigned to this match. */
    private void assertEligible(Person person, UUID matchId) {
        if (person.getStatus() == PersonStatus.SUSPENDED) {
            throw new ConflictException(LinkRequestMapper.fullName(person) + " cannot be assigned");
        }
        assignmentRepository.findByPersonIdAndMatchId(person.getId(), matchId).ifPresent(existing -> {
            throw new ConflictException(LinkRequestMapper.fullName(person) + " is already Match Scorer for this match");
        });
    }

    // ---------------------------------------------------------------- mapping

    /** The assignments as DTOs with batched loads (people, windows), active first. No email or phone. */
    private List<ScorerAssignmentDto> toDtos(List<ScorerAssignment> assignments, UUID me) {
        if (assignments.isEmpty()) {
            return List.of();
        }
        Map<UUID, ScorerAccess.Held> held = new HashMap<>();
        scorerAccess.evaluate(assignments).forEach(h -> held.put(h.assignment().getId(), h));
        Map<UUID, Person> people = personRepository
                .findAllById(assignments.stream().map(ScorerAssignment::getPersonId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Person::getId, p -> p));
        List<ScorerAssignmentDto> rows = new ArrayList<>();
        for (ScorerAssignment a : assignments) {
            Person person = people.get(a.getPersonId());
            ScorerAccess.Held h = held.get(a.getId());
            rows.add(mapper.toDto(
                    a,
                    person == null ? "" : LinkRequestMapper.fullName(person),
                    person != null && person.getStatus() == PersonStatus.PENDING,
                    h != null && h.active(),
                    h == null ? null : h.activeUntil(),
                    a.getPersonId().equals(me)));
        }
        rows.sort(Comparator
                .comparing((ScorerAssignmentDto d) -> !d.active())
                .thenComparing(ScorerAssignmentDto::name, String.CASE_INSENSITIVE_ORDER));
        return rows;
    }
}
