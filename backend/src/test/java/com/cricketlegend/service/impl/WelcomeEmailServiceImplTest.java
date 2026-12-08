package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.ScorerAssignment;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.service.EmailService;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

/** docs/specs/170 Test Plan: the welcome email renders the real checked-in template; the guides link follows the person's role. */
class WelcomeEmailServiceImplTest {

    private static final String BASE = "https://cricketlegend.co.za";
    private static final String SUPPORT = "support@cricketlegend.co.za";

    private final SpringTemplateEngine templateEngine = engine();
    private EmailService emailService;
    private PersonRepository personRepository;
    private RoleAssignmentRepository roleRepository;
    private TeamManagerAssignmentRepository teamManagerRepository;
    private ScorerAssignmentRepository scorerRepository;
    private com.cricketlegend.repository.PersonLinkRepository personLinkRepository;
    private Person person;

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
        personRepository = mock(PersonRepository.class);
        roleRepository = mock(RoleAssignmentRepository.class);
        teamManagerRepository = mock(TeamManagerAssignmentRepository.class);
        scorerRepository = mock(ScorerAssignmentRepository.class);
        personLinkRepository = mock(com.cricketlegend.repository.PersonLinkRepository.class);
        person = Person.builder().id(UUID.randomUUID()).firstName("Nia").lastName("Newcomer")
                .email("nia@example.com").build();
        when(personRepository.findById(person.getId())).thenReturn(Optional.of(person));
        when(roleRepository.findByPersonId(person.getId())).thenReturn(List.of());
        when(teamManagerRepository.findByPersonId(person.getId())).thenReturn(List.of());
        when(scorerRepository.findByPersonId(person.getId())).thenReturn(List.of());
    }

    private WelcomeEmailServiceImpl service(String baseUrl) {
        return new WelcomeEmailServiceImpl(personRepository, roleRepository, teamManagerRepository, scorerRepository,
                personLinkRepository, emailService, templateEngine, baseUrl, SUPPORT);
    }

    private String sentHtml(String baseUrl) {
        service(baseUrl).sendAfterCommit(person.getId());
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(emailService).send(any(), any(), any(), body.capture());
        return body.getValue();
    }

    private String sentHtml() {
        return sentHtml(BASE);
    }

    private void asClubManager() {
        when(roleRepository.findByPersonId(person.getId()))
                .thenReturn(List.of(RoleAssignment.builder().scopeType(ScopeType.CLUB).build()));
    }

    private void asTeamManager() {
        when(teamManagerRepository.findByPersonId(person.getId()))
                .thenReturn(List.of(mock(TeamManagerAssignment.class)));
    }

    private void asScorer() {
        when(scorerRepository.findByPersonId(person.getId())).thenReturn(List.of(mock(ScorerAssignment.class)));
    }

    @Test
    void theMessageSitsInsideTheCardUnderTheHeader() {
        String html = sentHtml();

        assertThat(html.indexOf("Cricket Legend")).isGreaterThanOrEqualTo(0).isLessThan(html.indexOf("Hi "));
        assertThat(html).containsPattern("(?s)<td[^>]*padding:24px[^>]*>\\s*<div[^>]*>\\s*<p[^>]*>Hi ");
    }

    @Test
    void theSubjectIsWelcomeToCricketLegendAndItGoesToThePerson() {
        service(BASE).sendAfterCommit(person.getId());

        verify(emailService).send(eq("nia@example.com"), any(), eq("Welcome to Cricket Legend"), any());
    }

    @Test
    void theGreetingUsesTheFirstNameOnly() {
        String html = sentHtml();

        assertThat(html).contains("Hi <span>Nia</span>,");
        assertThat(html).doesNotContain("Newcomer");
    }

    @Test
    void theLogInButtonOpensTheFrontPageLoginDialog() {
        String html = sentHtml();

        assertThat(html).containsPattern("(?s)<a[^>]*href=\"https://cricketlegend.co.za/\\?login=1\"[^>]*>\\s*Log In To Cricket Legend");
    }

    @Test
    void theGuidesButtonDefaultsToTheParentGuides() {
        assertThat(sentHtml()).containsPattern("(?s)<a[^>]*href=\"https://cricketlegend.co.za/guides\\?for=parent\"[^>]*>\\s*Watch The Guides");
    }

    @Test
    void aClubLevelRoleGetsTheClubManagerGuides() {
        asClubManager();

        assertThat(sentHtml()).contains("href=\"https://cricketlegend.co.za/guides?for=club-manager\"");
    }

    @Test
    void aTeamManagerOnlyGetsTheTeamManagerGuides() {
        asTeamManager();

        assertThat(sentHtml()).contains("href=\"https://cricketlegend.co.za/guides?for=team-manager\"");
    }

    @Test
    void aScorerOnlyGetsTheScorerGuides() {
        asScorer();

        assertThat(sentHtml()).contains("href=\"https://cricketlegend.co.za/guides?for=scorer\"");
    }

    @Test
    void aSectionScopedRoleIsNotClubLevelSoTheParentGuidesStay() {
        when(roleRepository.findByPersonId(person.getId()))
                .thenReturn(List.of(RoleAssignment.builder().scopeType(ScopeType.SECTION).build()));

        assertThat(sentHtml()).contains("for=parent");
    }

    @Test
    void theRoleOrderIsClubManagerThenTeamManagerThenScorer() {
        asScorer();
        asTeamManager();
        asClubManager();
        assertThat(sentHtml()).contains("for=club-manager").doesNotContain("for=team-manager").doesNotContain("for=scorer");
    }

    @Test
    void aTeamManagerWhoIsAlsoAScorerGetsTheTeamManagerGuides() {
        asScorer();
        asTeamManager();

        assertThat(sentHtml()).contains("for=team-manager").doesNotContain("for=scorer");
    }

    @Test
    void theAllGuidesAddressIsWrittenOutAsVisibleTextAndAsALink() {
        String html = sentHtml();

        assertThat(html).containsPattern("(?s)<a[^>]*href=\"https://cricketlegend.co.za/guides\"[^>]*>\\s*https://cricketlegend.co.za/guides\\s*</a>");
    }

    @Test
    void aTrailingSlashOnTheBaseDoesNotDoubleTheSlash() {
        String html = sentHtml(BASE + "/");

        assertThat(html).containsPattern("(?s)<a[^>]*href=\"https://cricketlegend.co.za/guides\"[^>]*>\\s*https://cricketlegend.co.za/guides\\s*</a>");
        assertThat(html).contains("href=\"https://cricketlegend.co.za/guides?for=parent\"");
        assertThat(html).doesNotContain("//guides").doesNotContain("co.za//");
    }

    @Test
    void theGuidesAreShortVideosNeedingNoSignIn() {
        assertThat(sentHtml()).contains("short videos").contains("do not need to sign in");
    }

    @Test
    void theClubApprovesEveryLink() {
        assertThat(sentHtml()).contains("Your club approves every link");
    }

    @Test
    void theSupportAddressIsALinkAndWrittenOut() {
        String html = sentHtml();

        assertThat(html).contains("href=\"mailto:" + SUPPORT + "\"");
        assertThat(html).containsPattern("(?s)<a[^>]*mailto:[^>]*>\\s*" + SUPPORT + "\\s*</a>");
    }

    @Test
    void noChildOrClubNameIsEverMentioned() {
        // the service loads no club, team or child data at all: only the person and their role cards
        String html = sentHtml();

        assertThat(html).doesNotContain("Newcomer").doesNotContainIgnoringCase("child's");
    }

    @Test
    void aMailFailureNeverThrows() {
        doThrow(new IllegalStateException("smtp down")).when(emailService).send(any(), any(), any(), any());

        assertThatCode(() -> service(BASE).sendAfterCommit(person.getId())).doesNotThrowAnyException();
    }

    @Test
    void aPersonWithNoEmailIsSkippedSilently() {
        person.setEmail(null);

        assertThatCode(() -> service(BASE).sendAfterCommit(person.getId())).doesNotThrowAnyException();
        org.mockito.Mockito.verifyNoInteractions(emailService);
    }

    // ---- docs/specs/171: a junior's own login gets no welcome email ----

    private void withOpenInvitation(com.cricketlegend.domain.PersonLinkLevel level) {
        when(personLinkRepository.findOpenInvitationsForEmail(eq("nia@example.com"), any()))
                .thenReturn(List.of(com.cricketlegend.domain.PersonLink.builder().id(UUID.randomUUID()).level(level).build()));
    }

    @Test
    void anOpenPlayerInvitationForTheEmailSuppressesTheWelcomeEmail() {
        withOpenInvitation(com.cricketlegend.domain.PersonLinkLevel.PLAYER);

        service(BASE).sendAfterCommit(person.getId());

        org.mockito.Mockito.verifyNoInteractions(emailService);
    }

    @Test
    void anOpenContactOrFollowerInvitationDoesNotSuppressTheWelcomeEmail() {
        withOpenInvitation(com.cricketlegend.domain.PersonLinkLevel.CONTACT);
        service(BASE).sendAfterCommit(person.getId());
        verify(emailService).send(eq("nia@example.com"), any(), any(), any());

        org.mockito.Mockito.reset(emailService);
        withOpenInvitation(com.cricketlegend.domain.PersonLinkLevel.FOLLOWER);
        service(BASE).sendAfterCommit(person.getId());
        verify(emailService).send(eq("nia@example.com"), any(), any(), any());
    }

    @Test
    void noInvitationAtAllStillSendsTheWelcomeEmail() {
        when(personLinkRepository.findOpenInvitationsForEmail(any(), any())).thenReturn(List.of());

        service(BASE).sendAfterCommit(person.getId());

        verify(emailService).send(eq("nia@example.com"), any(), any(), any());
    }
}
