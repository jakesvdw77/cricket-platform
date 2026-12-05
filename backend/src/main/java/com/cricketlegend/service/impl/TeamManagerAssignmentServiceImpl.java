package com.cricketlegend.service.impl;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Permission;
import com.cricketlegend.repository.SectionRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.dto.RecentNoteDto;
import com.cricketlegend.dto.TeamManagerPersonDto;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.RoleAssignmentRole;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.AddTeamManagerRequest;
import com.cricketlegend.dto.AddTeamManagerResultDto;
import com.cricketlegend.dto.TeamManagerAssignmentDto;
import com.cricketlegend.dto.TeamManagerLeagueOptionDto;
import com.cricketlegend.dto.TeamManagerNotesDto;
import com.cricketlegend.dto.UpdateTeamManagerNotesRequest;
import com.cricketlegend.exception.ConflictException;
import com.cricketlegend.exception.KeycloakProvisioningException;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.mapper.TeamManagerAssignmentMapper;
import com.cricketlegend.repository.LeagueAffiliationRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.KeycloakProvisioningService;
import com.cricketlegend.service.PersonService;
import com.cricketlegend.service.TeamManagerAssignmentService;
import com.cricketlegend.service.TeamManagerEmailService;
import com.cricketlegend.service.support.InvitationLimiter;
import com.cricketlegend.service.support.MatchSideNames;
import com.cricketlegend.service.support.ServerClock;
import com.cricketlegend.service.support.TeamManagerAccess;
import com.cricketlegend.service.support.TeamManagerNotes;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Optional;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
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
 * docs/specs/164-team-manager.md rules 9 to 14 and 17. One small private method per rule so the unit tests map one to one.
 * Assign, remove and notes changes each log one INFO line with ids only (never a name, email, number or note).
 */
@Service
public class TeamManagerAssignmentServiceImpl implements TeamManagerAssignmentService {

    private static final Logger log = LoggerFactory.getLogger(TeamManagerAssignmentServiceImpl.class);
    private static final DateTimeFormatter MATCH_DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK);

    private final AccessService accessService;
    private final TeamManagerAssignmentRepository assignmentRepository;
    private final TeamManagerAssignmentMapper mapper;
    private final TeamRepository teamRepository;
    private final MatchRepository matchRepository;
    private final SeasonRepository seasonRepository;
    private final LeagueSeasonRepository leagueSeasonRepository;
    private final LeagueRepository leagueRepository;
    private final LeagueAffiliationRepository affiliationRepository;
    private final PersonRepository personRepository;
    private final PersonService personService;
    private final KeycloakProvisioningService keycloakProvisioningService;
    private final TeamManagerEmailService emailService;
    private final InvitationLimiter invitationLimiter;
    private final TeamManagerAccess teamManagerAccess;
    private final RoleAssignmentRepository roleAssignmentRepository;
    private final SectionRepository sectionRepository;
    private final ScorerAssignmentRepository scorerRepository;

    public TeamManagerAssignmentServiceImpl(
            AccessService accessService,
            TeamManagerAssignmentRepository assignmentRepository,
            TeamManagerAssignmentMapper mapper,
            TeamRepository teamRepository,
            MatchRepository matchRepository,
            SeasonRepository seasonRepository,
            LeagueSeasonRepository leagueSeasonRepository,
            LeagueRepository leagueRepository,
            LeagueAffiliationRepository affiliationRepository,
            PersonRepository personRepository,
            PersonService personService,
            KeycloakProvisioningService keycloakProvisioningService,
            TeamManagerEmailService emailService,
            InvitationLimiter invitationLimiter,
            TeamManagerAccess teamManagerAccess,
            RoleAssignmentRepository roleAssignmentRepository,
            SectionRepository sectionRepository,
            ScorerAssignmentRepository scorerRepository) {
        this.accessService = accessService;
        this.assignmentRepository = assignmentRepository;
        this.mapper = mapper;
        this.teamRepository = teamRepository;
        this.matchRepository = matchRepository;
        this.seasonRepository = seasonRepository;
        this.leagueSeasonRepository = leagueSeasonRepository;
        this.leagueRepository = leagueRepository;
        this.affiliationRepository = affiliationRepository;
        this.personRepository = personRepository;
        this.personService = personService;
        this.keycloakProvisioningService = keycloakProvisioningService;
        this.emailService = emailService;
        this.invitationLimiter = invitationLimiter;
        this.teamManagerAccess = teamManagerAccess;
        this.roleAssignmentRepository = roleAssignmentRepository;
        this.sectionRepository = sectionRepository;
        this.scorerRepository = scorerRepository;
    }

    // ------------------------------------------------------------------ list

    @Override
    @Transactional(readOnly = true)
    public List<TeamManagerAssignmentDto> list(Authentication authentication, UUID clubId, UUID teamId) {
        Team team = teamInClub(clubId, teamId);
        accessService.assertCan(authentication, clubId, Permission.SELECTION_VIEW, team.getSectionId());
        UUID me = accessService.resolveCurrentPersonId(authentication);
        return toDtos(assignmentRepository.findByTeamId(teamId), me);
    }

    // --------------------------------------------------------- league options

    @Override
    @Transactional(readOnly = true)
    public List<TeamManagerLeagueOptionDto> leagueOptions(
            Authentication authentication, UUID clubId, UUID teamId, UUID seasonId) {
        Team team = teamInClub(clubId, teamId);
        accessService.assertCan(authentication, clubId, permissionFor(TeamManagerKind.LEAGUE), team.getSectionId());
        Set<UUID> leagueIds = affiliationRepository.findByTeamIdIn(Set.of(teamId)).stream()
                .filter(a -> seasonId.equals(a.getSeasonId()))
                .map(a -> a.getLeagueId())
                .collect(Collectors.toSet());
        if (leagueIds.isEmpty()) {
            return List.of();
        }
        Map<UUID, UUID> leagueSeasonByLeague = new HashMap<>();
        leagueSeasonRepository.findByLeagueIdInAndSeasonIdIn(leagueIds, Set.of(seasonId))
                .forEach(ls -> leagueSeasonByLeague.put(ls.getLeagueId(), ls.getId()));
        return leagueRepository.findAllById(leagueIds).stream()
                .filter(league -> clubId.equals(league.getClubId()))
                .map(league -> new TeamManagerLeagueOptionDto(
                        league.getId(), league.getName(), leagueSeasonByLeague.get(league.getId())))
                .sorted(Comparator.comparing(TeamManagerLeagueOptionDto::leagueName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamManagerPersonDto> recentPeople(Authentication authentication, UUID clubId, UUID matchId) {
        // docs/specs/165 rule 10: with a matchId the picker serves the Assign Match Scorer dialog, so the gate is the scorer one
        // (SELECTION_MANAGE or MATCHES_EDIT, held through the section of either side of the match); without it, 164's own gate.
        Match match = matchId == null ? null : matchRepository.findById(matchId)
                .filter(m -> clubId.equals(m.getClubId()))
                .orElseThrow(() -> new NotFoundException("Match not found: " + matchId));
        Permission second = match == null ? Permission.TEAMS_EDIT : Permission.MATCHES_EDIT;
        if (!accessService.can(authentication, clubId, Permission.SELECTION_MANAGE)
                && !accessService.can(authentication, clubId, second)) {
            throw new AccessDeniedException(match == null ? "Not allowed to assign team managers" : "Not allowed to assign scorers");
        }
        Set<UUID> matchSections = Set.of();
        if (match != null) {
            matchSections = accessService.resolveMatchSectionIds(clubId, match.getHomeTeamId(), match.getAwayTeamId());
            try {
                accessService.assertCanAnySection(authentication, clubId, Permission.SELECTION_MANAGE, matchSections);
            } catch (AccessDeniedException e) {
                accessService.assertCanAnySection(authentication, clubId, Permission.MATCHES_EDIT, matchSections);
            }
        }
        // Reach: the sections this caller can assign in (and, for a match, the sections of both its sides). Empty Optional means
        // club-wide. A section-scoped caller sees neither club-wide grant holders (spec 150 rule 8) nor people assigned outside
        // their reach.
        Optional<Set<UUID>> manage = accessService.sectionIdsFor(authentication, clubId, Permission.SELECTION_MANAGE);
        Optional<Set<UUID>> edit = accessService.sectionIdsFor(authentication, clubId, second);
        boolean clubWide = manage.isEmpty() || edit.isEmpty();
        Set<UUID> reach = new HashSet<>();
        manage.ifPresent(reach::addAll);
        edit.ifPresent(reach::addAll);
        reach.addAll(matchSections);

        // Club managers first (a manager who also manages the team), then people assigned here before. A person appears once.
        List<RoleAssignment> grants = new ArrayList<>();
        if (clubWide) {
            grants.addAll(roleAssignmentRepository.findByScopeTypeAndScopeId(ScopeType.CLUB, clubId));
        }
        List<UUID> sectionIds = sectionRepository.findByClubId(clubId).stream()
                .map(Section::getId)
                .filter(id -> clubWide || reach.contains(id))
                .toList();
        if (!sectionIds.isEmpty()) {
            grants.addAll(roleAssignmentRepository.findByScopeTypeAndScopeIdIn(ScopeType.SECTION, sectionIds));
        }
        Set<UUID> managerIds = new LinkedHashSet<>();
        grants.stream()
                .filter(g -> g.getRole() == RoleAssignmentRole.CLUB_ADMIN || g.getRole() == RoleAssignmentRole.MANAGER)
                .forEach(g -> managerIds.add(g.getPersonId()));

        Set<UUID> usedIds = usedBefore(clubId, clubWide, reach, managerIds);
        Map<UUID, Person> people = new HashMap<>();
        Set<UUID> all = new HashSet<>(managerIds);
        all.addAll(usedIds);
        personRepository.findAllById(all).forEach(p -> people.put(p.getId(), p));
        List<TeamManagerPersonDto> out = new ArrayList<>();
        managerIds.stream().map(people::get)
                .filter(TeamManagerAssignmentServiceImpl::usable)
                .sorted(Comparator.comparing((Person p) -> p.getFirstName() + " " + p.getLastName(), String.CASE_INSENSITIVE_ORDER))
                .forEach(p -> out.add(new TeamManagerPersonDto(p.getFirstName(), p.getLastName(), p.getEmail(), "CLUB_MANAGER")));
        usedIds.stream().map(people::get).filter(TeamManagerAssignmentServiceImpl::usable)
                .forEach(p -> out.add(new TeamManagerPersonDto(p.getFirstName(), p.getLastName(), p.getEmail(), "USED_BEFORE")));
        return out;
    }

    /**
     * The people this club assigned before, as a team manager or (docs/specs/165) a Match Scorer, most recent first, at most 30,
     * not already listed as a club manager. A team manager assignment is in reach when its team's section is; a scorer assignment
     * when the section of either of its match's teams is.
     */
    private Set<UUID> usedBefore(UUID clubId, boolean clubWide, Set<UUID> reach, Set<UUID> managerIds) {
        record Used(UUID personId, Instant at) {}
        List<TeamManagerAssignment> assignments = assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId);
        List<ScorerAssignment> scorers = scorerRepository.findByClubIdOrderByCreatedAtDesc(clubId);
        Map<UUID, Team> teams = new HashMap<>();
        Map<UUID, Match> scorerMatches = new HashMap<>();
        if (!clubWide) {
            Set<UUID> teamIds = assignments.stream().map(TeamManagerAssignment::getTeamId).collect(Collectors.toSet());
            matchRepository.findAllById(scorers.stream().map(ScorerAssignment::getMatchId).collect(Collectors.toSet()))
                    .forEach(m -> {
                        scorerMatches.put(m.getId(), m);
                        if (m.getHomeTeamId() != null) {
                            teamIds.add(m.getHomeTeamId());
                        }
                        if (m.getAwayTeamId() != null) {
                            teamIds.add(m.getAwayTeamId());
                        }
                    });
            teamRepository.findAllById(teamIds).forEach(t -> teams.put(t.getId(), t));
        }
        List<Used> candidates = new ArrayList<>();
        for (TeamManagerAssignment a : assignments) {
            Team team = teams.get(a.getTeamId());
            if (clubWide || (team != null && reach.contains(team.getSectionId()))) {
                candidates.add(new Used(a.getPersonId(), a.getCreatedAt()));
            }
        }
        for (ScorerAssignment a : scorers) {
            Match m = scorerMatches.get(a.getMatchId());
            boolean inReach = clubWide || (m != null && accessService
                    .resolveMatchSectionIds(clubId, m.getHomeTeamId(), m.getAwayTeamId(), teams).stream().anyMatch(reach::contains));
            if (inReach) {
                candidates.add(new Used(a.getPersonId(), a.getCreatedAt()));
            }
        }
        candidates.sort(Comparator.comparing(Used::at, Comparator.nullsLast(Comparator.reverseOrder())));
        Set<UUID> usedIds = new LinkedHashSet<>();
        for (Used u : candidates) {
            if (!managerIds.contains(u.personId())) {
                usedIds.add(u.personId());
            }
            if (usedIds.size() >= 30) {
                break;
            }
        }
        return usedIds;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecentNoteDto> recentNotes(Authentication authentication, UUID clubId, UUID teamId) {
        if (teamId != null) {
            teamInClub(clubId, teamId); // 404 for a team of another club
        }
        if (!accessService.can(authentication, clubId, Permission.SELECTION_MANAGE)
                && !accessService.can(authentication, clubId, Permission.TEAMS_EDIT)) {
            throw new AccessDeniedException("Not allowed to assign team managers");
        }
        Optional<Set<UUID>> manage = accessService.sectionIdsFor(authentication, clubId, Permission.SELECTION_MANAGE);
        Optional<Set<UUID>> edit = accessService.sectionIdsFor(authentication, clubId, Permission.TEAMS_EDIT);
        boolean clubWide = manage.isEmpty() || edit.isEmpty();
        Set<UUID> reach = new HashSet<>();
        manage.ifPresent(reach::addAll);
        edit.ifPresent(reach::addAll);

        List<TeamManagerAssignment> assignments = assignmentRepository.findByClubIdOrderByCreatedAtDesc(clubId).stream()
                .filter(a -> a.getNotes() != null && !a.getNotes().isBlank())
                .toList();
        Map<UUID, Team> teams = new HashMap<>();
        if (!clubWide) {
            teamRepository.findAllById(assignments.stream().map(TeamManagerAssignment::getTeamId).collect(Collectors.toSet()))
                    .forEach(t -> teams.put(t.getId(), t));
        }
        class Used {
            String text;
            Instant latest;
            int count;
            boolean sameTeam;
        }
        Map<String, Used> byKey = new LinkedHashMap<>();
        // Newest assignment first, so the first spelling met for a note is its most recent one.
        for (TeamManagerAssignment a : assignments) {
            Team team = teams.get(a.getTeamId());
            if (!clubWide && (team == null || !reach.contains(team.getSectionId()))) {
                continue;
            }
            for (String bullet : TeamManagerNotes.fromStored(a.getNotes())) {
                String text = bullet.trim();
                if (text.isEmpty()) {
                    continue;
                }
                Used u = byKey.computeIfAbsent(text.toLowerCase(Locale.ROOT), k -> {
                    Used fresh = new Used();
                    fresh.text = text;
                    fresh.latest = a.getCreatedAt();
                    return fresh;
                });
                u.count++;
                if (u.latest == null || (a.getCreatedAt() != null && a.getCreatedAt().isAfter(u.latest))) {
                    u.latest = a.getCreatedAt();
                }
                if (teamId != null && teamId.equals(a.getTeamId())) {
                    u.sameTeam = true;
                }
            }
        }
        List<RecentNoteDto> out = byKey.values().stream()
                .sorted(Comparator.comparing((Used u) -> !u.sameTeam)
                        .thenComparing(u -> u.latest, Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(u -> -u.count))
                .limit(50)
                .map(u -> new RecentNoteDto(u.text, u.sameTeam))
                .toList();
        log.info("Recent notes for club {} team {}: {} offered from {} assignments", clubId, teamId, out.size(), assignments.size());
        return out;
    }

    private static boolean usable(Person p) {
        return p != null && p.getStatus() != PersonStatus.SUSPENDED && p.getEmail() != null && !p.getEmail().isBlank();
    }

    // ------------------------------------------------------------------- add

    @Override
    @Transactional
    public AddTeamManagerResultDto add(
            Authentication authentication, UUID clubId, UUID teamId, AddTeamManagerRequest request) {
        Team team = teamInClub(clubId, teamId);
        TeamManagerKind kind = request.kind();
        accessService.assertCan(authentication, clubId, permissionFor(kind), team.getSectionId()); // rule 9
        UUID scopeId = validatedScope(clubId, team, request);
        String notes = TeamManagerNotes.toStored(request.notes()); // rule 17, 400 over the limits
        invitationLimiter.assertWithinLimit(clubId); // rule 10

        String email = request.email().trim().toLowerCase();
        Person person = personService.findOrCreatePerson(request.firstName().trim(), request.lastName().trim(), email, null);
        assertEligible(person, team, kind, scopeId);

        boolean accountExisted = person.getKeycloakUserId() != null || person.getKeycloakProvisionedAt() != null;
        UUID me = accessService.resolveCurrentPersonId(authentication);
        TeamManagerAssignment assignment = assignmentRepository.save(TeamManagerAssignment.builder()
                .clubId(clubId)
                .personId(person.getId())
                .teamId(teamId)
                .kind(kind)
                .seasonId(kind == TeamManagerKind.SEASON ? scopeId : null)
                .leagueSeasonId(kind == TeamManagerKind.LEAGUE ? scopeId : null)
                .matchId(kind == TeamManagerKind.MATCH ? scopeId : null)
                .grantedByPersonId(me)
                .notes(notes)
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
                log.error("Keycloak provisioning failed for person {} (team manager assignment {}, club {}): {}",
                        person.getId(), assignment.getId(), clubId, e.getMessage(), e);
            }
        }
        log.info("Team manager assigned: assignment={} person={} team={} kind={} club={} by={}",
                assignment.getId(), person.getId(), teamId, kind, clubId, me);
        return new AddTeamManagerResultDto(
                toDtos(List.of(assignment), me).get(0), accountExisted, invitationSent, invitationFailed);
    }

    // ------------------------------------------------------- notes and removal

    @Override
    @Transactional(readOnly = true)
    public TeamManagerNotesDto notes(Authentication authentication, UUID clubId, UUID assignmentId) {
        TeamManagerAssignment assignment = assignmentInClub(clubId, assignmentId);
        assertMayChange(authentication, clubId, assignment);
        return new TeamManagerNotesDto(TeamManagerNotes.fromStored(assignment.getNotes()));
    }

    @Override
    @Transactional
    public TeamManagerNotesDto updateNotes(
            Authentication authentication, UUID clubId, UUID assignmentId, UpdateTeamManagerNotesRequest request) {
        TeamManagerAssignment assignment = assignmentInClub(clubId, assignmentId);
        assertMayChange(authentication, clubId, assignment);
        assignment.setNotes(TeamManagerNotes.toStored(request.notes()));
        assignmentRepository.save(assignment);
        log.info("Team manager notes changed: assignment={} team={} club={} by={}", assignmentId, assignment.getTeamId(),
                clubId, accessService.resolveCurrentPersonId(authentication));
        return new TeamManagerNotesDto(TeamManagerNotes.fromStored(assignment.getNotes()));
    }

    @Override
    @Transactional
    public void remove(Authentication authentication, UUID clubId, UUID assignmentId) {
        TeamManagerAssignment assignment = assignmentInClub(clubId, assignmentId);
        assertMayChange(authentication, clubId, assignment);
        UUID me = accessService.resolveCurrentPersonId(authentication);
        // Rule 12 (revised 2026-12-05): a person may remove their own assignment; it grants no permission, so nobody is locked out.
        assignmentRepository.delete(assignment);
        log.info("Team manager removed: assignment={} person={} team={} kind={} club={} by={}",
                assignmentId, assignment.getPersonId(), assignment.getTeamId(), assignment.getKind(), clubId, me);
    }

    // ------------------------------------------------------------------ rules

    /** Rule 9: a match needs SELECTION_MANAGE, a season or league needs TEAMS_EDIT. */
    private static Permission permissionFor(TeamManagerKind kind) {
        return kind == TeamManagerKind.MATCH ? Permission.SELECTION_MANAGE : Permission.TEAMS_EDIT;
    }

    private void assertMayChange(Authentication authentication, UUID clubId, TeamManagerAssignment assignment) {
        Team team = teamRepository.findById(assignment.getTeamId())
                .orElseThrow(() -> new NotFoundException("Team manager not found: " + assignment.getId()));
        accessService.assertCan(authentication, clubId, permissionFor(assignment.getKind()), team.getSectionId());
    }

    /** Rules 9 and 13: an own team of this club (404 otherwise, so another club's id is never revealed). */
    private Team teamInClub(UUID clubId, UUID teamId) {
        return teamRepository.findById(teamId)
                .filter(team -> clubId.equals(team.getClubId()))
                .orElseThrow(() -> new NotFoundException("Team not found: " + teamId));
    }

    /** An assignment of this club (404 otherwise). */
    private TeamManagerAssignment assignmentInClub(UUID clubId, UUID assignmentId) {
        return assignmentRepository.findById(assignmentId)
                .filter(a -> clubId.equals(a.getClubId()))
                .orElseThrow(() -> new NotFoundException("Team manager not found: " + assignmentId));
    }

    /** The one scope id the kind uses, checked against the club and the team (400 for a wrong combination, 404 not in the club). */
    private UUID validatedScope(UUID clubId, Team team, AddTeamManagerRequest request) {
        switch (request.kind()) {
            case MATCH -> {
                requireOnly(request.matchId(), request.seasonId() == null && request.leagueSeasonId() == null,
                        "An on-the-day assignment needs a match only");
                Match match = matchRepository.findById(request.matchId())
                        .filter(m -> clubId.equals(m.getClubId()))
                        .orElseThrow(() -> new NotFoundException("Match not found: " + request.matchId()));
                if (!team.getId().equals(match.getHomeTeamId()) && !team.getId().equals(match.getAwayTeamId())) {
                    throw new ValidationException("This team does not play in that match");
                }
                return match.getId();
            }
            case SEASON -> {
                requireOnly(request.seasonId(), request.matchId() == null && request.leagueSeasonId() == null,
                        "A season assignment needs a season only");
                return seasonRepository.findById(request.seasonId())
                        .filter(s -> clubId.equals(s.getClubId()))
                        .map(Season::getId)
                        .orElseThrow(() -> new NotFoundException("Season not found: " + request.seasonId()));
            }
            default -> {
                requireOnly(request.leagueSeasonId(), request.matchId() == null && request.seasonId() == null,
                        "A league assignment needs a league season only");
                LeagueSeason leagueSeason = leagueSeasonRepository.findById(request.leagueSeasonId())
                        .orElseThrow(() -> new NotFoundException("League season not found: " + request.leagueSeasonId()));
                boolean inClub = leagueRepository.findById(leagueSeason.getLeagueId())
                        .map(league -> clubId.equals(league.getClubId())).orElse(false);
                if (!inClub) {
                    throw new NotFoundException("League season not found: " + request.leagueSeasonId());
                }
                if (!affiliationRepository.existsByLeagueIdAndTeamIdAndSeasonId(
                        leagueSeason.getLeagueId(), team.getId(), leagueSeason.getSeasonId())) {
                    throw new ValidationException("This team does not play in that league and season");
                }
                return leagueSeason.getId();
            }
        }
    }

    private static void requireOnly(UUID scopeId, boolean othersEmpty, String message) {
        if (scopeId == null || !othersEmpty) {
            throw new ValidationException(message);
        }
    }

    /** Rules 10 and 11: not suspended, not already assigned the same way. */
    private void assertEligible(Person person, Team team, TeamManagerKind kind, UUID scopeId) {
        if (person.getStatus() == PersonStatus.SUSPENDED) {
            throw new ConflictException(LinkRequestMapper.fullName(person) + " cannot be assigned");
        }
        assignmentRepository.findDuplicate(person.getId(), team.getId(), kind, scopeId).ifPresent(existing -> {
            throw new ConflictException(LinkRequestMapper.fullName(person) + " is already assigned to " + team.getName()
                    + " for this " + switch (kind) {
                        case SEASON -> "season";
                        case LEAGUE -> "league";
                        case MATCH -> "match";
                    });
        });
    }

    // ---------------------------------------------------------------- mapping

    /** The assignments as DTOs with batched loads (people, windows, scope labels), active first. No email, phone or notes. */
    private List<TeamManagerAssignmentDto> toDtos(List<TeamManagerAssignment> assignments, UUID me) {
        if (assignments.isEmpty()) {
            return List.of();
        }
        Map<UUID, TeamManagerAccess.Held> held = new HashMap<>();
        teamManagerAccess.evaluate(assignments).forEach(h -> held.put(h.assignment().getId(), h));
        Map<UUID, Person> people = personRepository
                .findAllById(assignments.stream().map(TeamManagerAssignment::getPersonId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Person::getId, p -> p));
        Labels labels = labels(assignments);
        List<TeamManagerAssignmentDto> rows = new ArrayList<>();
        for (TeamManagerAssignment a : assignments) {
            Person person = people.get(a.getPersonId());
            TeamManagerAccess.Held h = held.get(a.getId());
            rows.add(mapper.toDto(
                    a,
                    person == null ? "" : LinkRequestMapper.fullName(person),
                    labels.of(a),
                    person != null && person.getStatus() == PersonStatus.PENDING,
                    h != null && h.active(),
                    h == null ? null : h.activeUntil(),
                    a.getPersonId().equals(me)));
        }
        rows.sort(Comparator
                .comparing((TeamManagerAssignmentDto d) -> !d.active())
                .thenComparing(d -> d.kind() == TeamManagerKind.MATCH)
                .thenComparing(TeamManagerAssignmentDto::name, String.CASE_INSENSITIVE_ORDER));
        return rows;
    }

    private Labels labels(List<TeamManagerAssignment> assignments) {
        Set<UUID> matchIds = new HashSet<>();
        Set<UUID> seasonIds = new HashSet<>();
        Set<UUID> leagueSeasonIds = new HashSet<>();
        for (TeamManagerAssignment a : assignments) {
            switch (a.getKind()) {
                case MATCH -> matchIds.add(a.getMatchId());
                case SEASON -> seasonIds.add(a.getSeasonId());
                case LEAGUE -> leagueSeasonIds.add(a.getLeagueSeasonId());
            }
        }
        Map<UUID, Match> matches = matchRepository.findAllById(matchIds).stream()
                .collect(Collectors.toMap(Match::getId, m -> m));
        Map<UUID, LeagueSeason> leagueSeasons = leagueSeasonRepository.findAllById(leagueSeasonIds).stream()
                .collect(Collectors.toMap(LeagueSeason::getId, ls -> ls));
        leagueSeasons.values().forEach(ls -> seasonIds.add(ls.getSeasonId()));
        Map<UUID, Season> seasons = seasonRepository.findAllById(seasonIds).stream()
                .collect(Collectors.toMap(Season::getId, s -> s));
        Map<UUID, League> leagues = leagueRepository
                .findAllById(leagueSeasons.values().stream().map(LeagueSeason::getLeagueId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(League::getId, l -> l));
        Set<UUID> teamIds = new HashSet<>();
        matches.values().forEach(m -> {
            if (m.getHomeTeamId() != null) {
                teamIds.add(m.getHomeTeamId());
            }
            if (m.getAwayTeamId() != null) {
                teamIds.add(m.getAwayTeamId());
            }
        });
        Map<UUID, Team> teams = teamRepository.findAllById(teamIds).stream().collect(Collectors.toMap(Team::getId, t -> t));
        return new Labels(matches, seasons, leagueSeasons, leagues, teams);
    }

    private record Labels(
            Map<UUID, Match> matches, Map<UUID, Season> seasons, Map<UUID, LeagueSeason> leagueSeasons,
            Map<UUID, League> leagues, Map<UUID, Team> teams) {

        String of(TeamManagerAssignment a) {
            return switch (a.getKind()) {
                case SEASON -> {
                    Season s = seasons.get(a.getSeasonId());
                    yield s == null ? "Season" : "Season " + s.getLabel();
                }
                case LEAGUE -> {
                    LeagueSeason ls = leagueSeasons.get(a.getLeagueSeasonId());
                    League league = ls == null ? null : leagues.get(ls.getLeagueId());
                    Season s = ls == null ? null : seasons.get(ls.getSeasonId());
                    yield (league == null ? "League" : league.getName()) + (s == null ? "" : " " + s.getLabel());
                }
                case MATCH -> {
                    Match m = matches.get(a.getMatchId());
                    if (m == null) {
                        yield "Match";
                    }
                    boolean home = a.getTeamId().equals(m.getHomeTeamId());
                    String opposition = home ? MatchSideNames.away(m, teams) : MatchSideNames.home(m, teams);
                    yield "Against " + (opposition == null ? "TBC" : opposition) + ", "
                            + MATCH_DAY.format(ServerClock.localDate(m.getMatchDate()));
                }
            };
        }
    }
}
