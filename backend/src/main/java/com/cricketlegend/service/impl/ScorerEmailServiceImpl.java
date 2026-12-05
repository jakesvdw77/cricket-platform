package com.cricketlegend.service.impl;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.EmailService;
import com.cricketlegend.service.ScorerEmailService;
import com.cricketlegend.service.support.AfterCommit;
import com.cricketlegend.service.support.MatchSideNames;
import com.cricketlegend.service.support.ServerClock;
import com.cricketlegend.service.support.TeamManagerWindow;
import java.net.URI;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

/** docs/specs/165 rule 9: mirrors {@link TeamManagerEmailServiceImpl}; sends after commit and never throws. */
@Service
public class ScorerEmailServiceImpl implements ScorerEmailService {

    private static final Logger log = LoggerFactory.getLogger(ScorerEmailServiceImpl.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.UK);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.UK);
    private static final DateTimeFormatter ENDS = DateTimeFormatter.ofPattern("EEEE d MMMM 'at' HH:mm", Locale.UK);

    private final ScorerAssignmentRepository assignmentRepository;
    private final PersonRepository personRepository;
    private final ClubRepository clubRepository;
    private final ClubProfileRepository clubProfileRepository;
    private final TeamRepository teamRepository;
    private final MatchRepository matchRepository;
    private final EmailService emailService;
    private final SpringTemplateEngine templateEngine;
    private final String frontendBaseUrl;
    private final String supportAddress;

    public ScorerEmailServiceImpl(
            ScorerAssignmentRepository assignmentRepository,
            PersonRepository personRepository,
            ClubRepository clubRepository,
            ClubProfileRepository clubProfileRepository,
            TeamRepository teamRepository,
            MatchRepository matchRepository,
            EmailService emailService,
            SpringTemplateEngine templateEngine,
            @Value("${app.frontend.base-url}") String frontendBaseUrl,
            @Value("${app.mail.support-address}") String supportAddress) {
        this.assignmentRepository = assignmentRepository;
        this.personRepository = personRepository;
        this.clubRepository = clubRepository;
        this.clubProfileRepository = clubProfileRepository;
        this.teamRepository = teamRepository;
        this.matchRepository = matchRepository;
        this.emailService = emailService;
        this.templateEngine = templateEngine;
        this.frontendBaseUrl = frontendBaseUrl;
        this.supportAddress = supportAddress;
    }

    @Override
    public void sendAfterCommit(UUID assignmentId) {
        AfterCommit.run(() -> sendNow(assignmentId));
    }

    private void sendNow(UUID assignmentId) {
        try {
            ScorerAssignment assignment = assignmentRepository.findById(assignmentId).orElse(null);
            if (assignment == null) {
                return;
            }
            Person person = personRepository.findById(assignment.getPersonId()).orElse(null);
            Club club = clubRepository.findById(assignment.getClubId()).orElse(null);
            Match match = matchRepository.findById(assignment.getMatchId()).orElse(null);
            if (person == null || person.getEmail() == null || club == null || match == null) {
                return;
            }
            Person sender = assignment.getGrantedByPersonId() == null
                    ? null
                    : personRepository.findById(assignment.getGrantedByPersonId()).orElse(null);
            String senderName = sender == null ? club.getName() : LinkRequestMapper.fullName(sender);

            ZoneId zone = ZoneId.systemDefault();
            String matchName = matchName(match);
            String matchLine = DAY.format(match.getMatchDate().atZone(zone)) + " at "
                    + TIME.format(match.getMatchDate().atZone(zone));
            int hours = clubProfileRepository.findById(club.getId()).map(ClubProfile::getTeamManagerAccessHours).orElse(24);
            TeamManagerWindow.Result window = TeamManagerWindow.evaluate(
                    TeamManagerKind.MATCH, match.getMatchDate(), match.isActive(), hours, null, ServerClock.now());
            Instant until = window.activeUntil();
            String accessEnds = until == null ? null : ENDS.format(until.atZone(zone));
            String subject = senderName + " made you Match Scorer for " + matchName;

            Context context = new Context();
            context.setVariable("subject", subject);
            context.setVariable("senderName", senderName);
            context.setVariable("matchName", matchName);
            context.setVariable("matchLine", matchLine);
            context.setVariable("accessEnds", accessEnds);
            context.setVariable("clubName", club.getName());
            context.setVariable("hubUrl", hubUrl(club.getSlug()));
            context.setVariable("supportAddress", supportAddress);
            String html = templateEngine.process("email/scorer-assigned", context);

            emailService.send(person.getEmail(), LinkRequestMapper.fullName(person), subject, html);
            log.info("Scorer email sent: assignment={} club={}", assignmentId, club.getId());
        } catch (Exception e) {
            // the assignment stands and the person sees the Scorer view next time they sign in
            log.warn("Scorer email failed: assignment={} reason={}", assignmentId, e.getClass().getSimpleName());
        }
    }

    /** "Home v Away" with the real team names where the sides are teams. */
    private String matchName(Match match) {
        Map<UUID, Team> teams = new HashMap<>();
        Set<UUID> ids = new java.util.HashSet<>();
        if (match.getHomeTeamId() != null) {
            ids.add(match.getHomeTeamId());
        }
        if (match.getAwayTeamId() != null) {
            ids.add(match.getAwayTeamId());
        }
        teamRepository.findAllById(ids).forEach(t -> teams.put(t.getId(), t));
        String home = MatchSideNames.home(match, teams);
        String away = MatchSideNames.away(match, teams);
        return (home == null || home.isBlank() ? "TBC" : home) + " v " + (away == null || away.isBlank() ? "TBC" : away);
    }

    private String hubUrl(String slug) {
        URI base = URI.create(frontendBaseUrl);
        return base.getScheme() + "://" + slug + "." + base.getAuthority() + "/account/scorer";
    }
}
