package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.ClubStatus;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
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
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

/**
 * docs/specs/164 rule 10 and docs/specs/167 rule 6: the team manager invitation email renders the real checked-in
 * template; the guide link is on the root domain, the Open Team Manager button on the club subdomain.
 */
class TeamManagerEmailServiceImplTest {

    private static final String BASE = "https://cricketlegend.co.za";
    private static final String SUPPORT = "support@cricketlegend.co.za";

    private final SpringTemplateEngine templateEngine = engine();
    private EmailService emailService;
    private UUID assignmentId;
    private TeamManagerAssignmentRepository assignmentRepository;
    private PersonRepository personRepository;
    private ClubRepository clubRepository;
    private TeamRepository teamRepository;
    private SeasonRepository seasonRepository;

    private static SpringTemplateEngine engine() {
        ClassLoaderTemplateResolver resolver = new ClassLoaderTemplateResolver();
        resolver.setPrefix("templates/");
        resolver.setSuffix(".html");
        resolver.setTemplateMode(TemplateMode.HTML);
        resolver.setCharacterEncoding("UTF-8");
        SpringTemplateEngine engine = new SpringTemplateEngine();
        engine.setTemplateResolver(resolver);
        return engine;
    }

    @BeforeEach
    void setUp() {
        emailService = mock(EmailService.class);
        assignmentRepository = mock(TeamManagerAssignmentRepository.class);
        personRepository = mock(PersonRepository.class);
        clubRepository = mock(ClubRepository.class);
        teamRepository = mock(TeamRepository.class);
        seasonRepository = mock(SeasonRepository.class);

        Club club = new Club();
        club.setId(UUID.randomUUID());
        club.setName("Hillcrest CC");
        club.setSlug("hillcrest");
        club.setStatus(ClubStatus.ACTIVE);
        Person manager = Person.builder().id(UUID.randomUUID()).firstName("Mia").lastName("Manager")
                .email("mia@example.com").build();
        Person sender = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("Parent").build();
        Team team = Team.builder().id(UUID.randomUUID()).clubId(club.getId()).name("First XI").build();
        Season season = Season.builder().id(UUID.randomUUID()).clubId(club.getId()).label("2026/27").build();
        TeamManagerAssignment assignment = TeamManagerAssignment.builder().id(UUID.randomUUID())
                .clubId(club.getId()).personId(manager.getId()).teamId(team.getId())
                .kind(TeamManagerKind.SEASON).seasonId(season.getId()).grantedByPersonId(sender.getId()).build();
        assignmentId = assignment.getId();

        when(assignmentRepository.findById(assignmentId)).thenReturn(Optional.of(assignment));
        when(personRepository.findById(manager.getId())).thenReturn(Optional.of(manager));
        when(personRepository.findById(sender.getId())).thenReturn(Optional.of(sender));
        when(clubRepository.findById(club.getId())).thenReturn(Optional.of(club));
        when(teamRepository.findById(team.getId())).thenReturn(Optional.of(team));
        when(seasonRepository.findById(season.getId())).thenReturn(Optional.of(season));
    }

    private TeamManagerEmailServiceImpl service(String baseUrl) {
        return new TeamManagerEmailServiceImpl(assignmentRepository, personRepository, clubRepository,
                mock(ClubProfileRepository.class), teamRepository, mock(MatchRepository.class), seasonRepository,
                mock(LeagueSeasonRepository.class), mock(LeagueRepository.class), emailService, templateEngine,
                baseUrl, SUPPORT);
    }

    private String sentHtml() {
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(emailService).send(any(), any(), any(), body.capture());
        return body.getValue();
    }

    /** The shared layout must put the message inside its card cell (th:insert); with th:replace the message ended up loose in a table row. */
    @Test
    void theMessageSitsInsideTheCardUnderTheHeader() {
        service(BASE).sendAfterCommit(assignmentId);

        String html = sentHtml();
        assertThat(html.indexOf("Cricket Legend")).isGreaterThanOrEqualTo(0).isLessThan(html.indexOf("Hi,"));
        assertThat(html).containsPattern("(?s)<td[^>]*padding:24px[^>]*>\\s*<div[^>]*>\\s*<p[^>]*>Hi,");
    }

    @Test
    void linksToTheGuideOnTheRootDomain() {
        service(BASE).sendAfterCommit(assignmentId);

        assertThat(sentHtml()).contains("href=\"https://cricketlegend.co.za/guides/team-manager\"");
    }

    @Test
    void aTrailingSlashOnTheBaseDoesNotDoubleTheSlashInTheGuideLink() {
        service(BASE + "/").sendAfterCommit(assignmentId);

        String html = sentHtml();
        assertThat(html).contains("href=\"https://cricketlegend.co.za/guides/team-manager\"");
        assertThat(html).doesNotContain("//guides");
    }

    @Test
    void theGuideStaysOnTheRootDomainWhileTheButtonGoesToTheClubSubdomain() {
        service(BASE).sendAfterCommit(assignmentId);

        String html = sentHtml();
        assertThat(html).contains("href=\"https://hillcrest.cricketlegend.co.za/account/team-manager\"");
        assertThat(html).doesNotContain("hillcrest.cricketlegend.co.za/guides");
    }

    @Test
    void theFooterShowsTheSupportAddress() {
        service(BASE).sendAfterCommit(assignmentId);

        assertThat(sentHtml()).contains("mailto:" + SUPPORT);
    }

    @Test
    void theSubjectNamesTheSenderRoleAndTeamAndIsSentToTheManager() {
        service(BASE).sendAfterCommit(assignmentId);

        verify(emailService).send(org.mockito.ArgumentMatchers.eq("mia@example.com"), any(),
                org.mockito.ArgumentMatchers.eq("Pat Parent made you Team Manager of First XI"), any());
    }

    @Test
    void aMailFailureNeverThrows() {
        doThrow(new IllegalStateException("smtp down")).when(emailService).send(any(), any(), any(), any());

        assertThatCode(() -> service(BASE).sendAfterCommit(assignmentId)).doesNotThrowAnyException();
    }
}
