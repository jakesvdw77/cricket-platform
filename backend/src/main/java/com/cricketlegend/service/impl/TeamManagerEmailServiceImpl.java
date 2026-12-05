package com.cricketlegend.service.impl;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeagueSeason;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.mapper.LinkRequestMapper;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.LeagueRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.repository.TeamRepository;
import com.cricketlegend.service.EmailService;
import com.cricketlegend.service.TeamManagerEmailService;
import com.cricketlegend.service.support.AfterCommit;
import com.cricketlegend.service.support.MatchSideNames;
import com.cricketlegend.service.support.ServerClock;
import com.cricketlegend.service.support.TeamManagerWindow;
import java.net.URI;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

/** docs/specs/164 rule 10: mirrors {@link AccessGrantEmailServiceImpl}; sends after commit and never throws. */
@Service
public class TeamManagerEmailServiceImpl implements TeamManagerEmailService {

    private static final Logger log = LoggerFactory.getLogger(TeamManagerEmailServiceImpl.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.UK);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.UK);
    private static final DateTimeFormatter ENDS = DateTimeFormatter.ofPattern("EEEE d MMMM 'at' HH:mm", Locale.UK);

    private final TeamManagerAssignmentRepository assignmentRepository;
    private final PersonRepository personRepository;
    private final ClubRepository clubRepository;
    private final ClubProfileRepository clubProfileRepository;
    private final TeamRepository teamRepository;
    private final MatchRepository matchRepository;
    private final SeasonRepository seasonRepository;
    private final LeagueSeasonRepository leagueSeasonRepository;
    private final LeagueRepository leagueRepository;
    private final EmailService emailService;
    private final SpringTemplateEngine templateEngine;
    private final String frontendBaseUrl;
    private final String supportAddress;

    public TeamManagerEmailServiceImpl(
            TeamManagerAssignmentRepository assignmentRepository,
            PersonRepository personRepository,
            ClubRepository clubRepository,
            ClubProfileRepository clubProfileRepository,
            TeamRepository teamRepository,
            MatchRepository matchRepository,
            SeasonRepository seasonRepository,
            LeagueSeasonRepository leagueSeasonRepository,
            LeagueRepository leagueRepository,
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
        this.seasonRepository = seasonRepository;
        this.leagueSeasonRepository = leagueSeasonRepository;
        this.leagueRepository = leagueRepository;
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
            TeamManagerAssignment assignment = assignmentRepository.findById(assignmentId).orElse(null);
            if (assignment == null) {
                return;
            }
            Person person = personRepository.findById(assignment.getPersonId()).orElse(null);
            Club club = clubRepository.findById(assignment.getClubId()).orElse(null);
            Team team = teamRepository.findById(assignment.getTeamId()).orElse(null);
            if (person == null || person.getEmail() == null || club == null || team == null) {
                return;
            }
            Person sender = assignment.getGrantedByPersonId() == null
                    ? null
                    : personRepository.findById(assignment.getGrantedByPersonId()).orElse(null);
            String senderName = sender == null ? club.getName() : LinkRequestMapper.fullName(sender);

            String role;
            String scope;
            String matchLine = null;
            String accessEnds = null;
            switch (assignment.getKind()) {
                case MATCH -> {
                    role = "On The Day Manager";
                    Match match = matchRepository.findById(assignment.getMatchId()).orElse(null);
                    if (match == null) {
                        return;
                    }
                    String opposition = opposition(match, team);
                    ZoneId zone = ZoneId.systemDefault();
                    scope = "the match against " + opposition;
                    matchLine = DAY.format(match.getMatchDate().atZone(zone)) + " at "
                            + TIME.format(match.getMatchDate().atZone(zone));
                    int hours = clubProfileRepository.findById(club.getId())
                            .map(ClubProfile::getTeamManagerAccessHours).orElse(24);
                    TeamManagerWindow.Result window = TeamManagerWindow.evaluate(
                            assignment.getKind(), match.getMatchDate(), match.isActive(), hours, null, ServerClock.now());
                    Instant until = window.activeUntil();
                    accessEnds = until == null ? null : ENDS.format(until.atZone(zone));
                }
                case SEASON -> {
                    role = "Team Manager";
                    Season season = seasonRepository.findById(assignment.getSeasonId()).orElse(null);
                    scope = season == null ? "the season" : "the " + season.getLabel() + " season";
                }
                default -> {
                    role = "Team Manager";
                    LeagueSeason leagueSeason = leagueSeasonRepository.findById(assignment.getLeagueSeasonId()).orElse(null);
                    League league = leagueSeason == null ? null : leagueRepository.findById(leagueSeason.getLeagueId()).orElse(null);
                    Season season = leagueSeason == null ? null : seasonRepository.findById(leagueSeason.getSeasonId()).orElse(null);
                    scope = (league == null ? "the league" : league.getName())
                            + (season == null ? "" : " (" + season.getLabel() + ")");
                }
            }
            String subject = senderName + " made you " + role + " of " + team.getName();

            Context context = new Context();
            context.setVariable("subject", subject);
            context.setVariable("senderName", senderName);
            context.setVariable("roleName", role);
            context.setVariable("teamName", team.getName());
            context.setVariable("scope", scope);
            context.setVariable("matchLine", matchLine);
            context.setVariable("accessEnds", accessEnds);
            context.setVariable("clubName", club.getName());
            context.setVariable("hubUrl", hubUrl(club.getSlug()));
            context.setVariable("guideUrl", guideUrl());
            context.setVariable("supportAddress", supportAddress);
            String html = templateEngine.process("email/team-manager-assigned", context);

            emailService.send(person.getEmail(), LinkRequestMapper.fullName(person), subject, html);
            log.info("Team manager email sent: assignment={} club={}", assignmentId, club.getId());
        } catch (Exception e) {
            // the assignment stands and the person sees the Team Manager view next time they sign in
            log.warn("Team manager email failed: assignment={} reason={}", assignmentId, e.toString());
        }
    }

    private String opposition(Match match, Team team) {
        boolean home = team.getId().equals(match.getHomeTeamId());
        Map<UUID, Team> teams = new java.util.HashMap<>();
        UUID otherId = home ? match.getAwayTeamId() : match.getHomeTeamId();
        if (otherId != null) {
            teamRepository.findById(otherId).ifPresent(t -> teams.put(t.getId(), t));
        }
        String name = home ? MatchSideNames.away(match, teams) : MatchSideNames.home(match, teams);
        return name == null || name.isBlank() ? "the opposition" : name;
    }

    /** The public Team Manager guide on the root domain (spec 167): the same address for every club. */
    private String guideUrl() {
        String base = frontendBaseUrl.endsWith("/") ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1) : frontendBaseUrl;
        return base + "/guides/team-manager";
    }

    private String hubUrl(String slug) {
        URI base = URI.create(frontendBaseUrl);
        return base.getScheme() + "://" + slug + "." + base.getAuthority() + "/account/team-manager";
    }
}
