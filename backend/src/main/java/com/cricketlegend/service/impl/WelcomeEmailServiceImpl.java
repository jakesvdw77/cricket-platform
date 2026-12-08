package com.cricketlegend.service.impl;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.RoleAssignmentRepository;
import com.cricketlegend.repository.ScorerAssignmentRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.cricketlegend.service.EmailService;
import com.cricketlegend.service.WelcomeEmailService;
import com.cricketlegend.service.support.AfterCommit;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

/** docs/specs/170: mirrors {@link TeamManagerEmailServiceImpl}; sends after commit and never throws. */
@Service
public class WelcomeEmailServiceImpl implements WelcomeEmailService {

    private static final Logger log = LoggerFactory.getLogger(WelcomeEmailServiceImpl.class);
    static final String SUBJECT = "Welcome to Cricket Legend";

    private final PersonRepository personRepository;
    private final RoleAssignmentRepository roleAssignmentRepository;
    private final TeamManagerAssignmentRepository teamManagerAssignmentRepository;
    private final ScorerAssignmentRepository scorerAssignmentRepository;
    private final PersonLinkRepository personLinkRepository;
    private final EmailService emailService;
    private final SpringTemplateEngine templateEngine;
    private final String frontendBaseUrl;
    private final String supportAddress;

    public WelcomeEmailServiceImpl(
            PersonRepository personRepository,
            RoleAssignmentRepository roleAssignmentRepository,
            TeamManagerAssignmentRepository teamManagerAssignmentRepository,
            ScorerAssignmentRepository scorerAssignmentRepository,
            PersonLinkRepository personLinkRepository,
            EmailService emailService,
            SpringTemplateEngine templateEngine,
            @Value("${app.frontend.base-url}") String frontendBaseUrl,
            @Value("${app.mail.support-address}") String supportAddress) {
        this.personRepository = personRepository;
        this.roleAssignmentRepository = roleAssignmentRepository;
        this.teamManagerAssignmentRepository = teamManagerAssignmentRepository;
        this.scorerAssignmentRepository = scorerAssignmentRepository;
        this.personLinkRepository = personLinkRepository;
        this.emailService = emailService;
        this.templateEngine = templateEngine;
        this.frontendBaseUrl = frontendBaseUrl;
        this.supportAddress = supportAddress;
    }

    @Override
    public void sendAfterCommit(UUID personId) {
        AfterCommit.run(() -> sendNow(personId));
    }

    private void sendNow(UUID personId) {
        try {
            Person person = personRepository.findById(personId).orElse(null);
            if (person == null || person.getEmail() == null || person.getEmail().isBlank()) {
                return;
            }
            if (hasOpenPlayerInvitation(person.getEmail())) {
                // docs/specs/171: a junior's own login (invited by the main contact) gets no welcome email; a self-registered
                // child has no date of birth, so the under-18 rule cannot see them
                log.info("Welcome email skipped: person={} reason=player-invitation", personId);
                return;
            }
            String base = frontendBaseUrl.endsWith("/")
                    ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                    : frontendBaseUrl;
            Context context = new Context();
            context.setVariable("subject", SUBJECT);
            context.setVariable("firstName", person.getFirstName());
            context.setVariable("siteUrl", base + "/?login=1"); // opens the front page Log in dialog: a new person has no club address to hand
            context.setVariable("guidesUrl", base + "/guides?for=" + guideRole(personId));
            context.setVariable("allGuidesUrl", base + "/guides");
            context.setVariable("supportAddress", supportAddress);
            String html = templateEngine.process("email/welcome", context);

            emailService.send(person.getEmail(), person.getFirstName(), SUBJECT, html);
            log.info("Welcome email sent: person={}", personId);
        } catch (Exception e) {
            // sign-in is unaffected; welcome_sent_at is already set so nothing retries
            log.warn("Welcome email failed: person={} reason={}", personId, e.getClass().getSimpleName());
        }
    }

    private boolean hasOpenPlayerInvitation(String email) {
        return personLinkRepository.findOpenInvitationsForEmail(email, Instant.now()).stream()
                .map(PersonLink::getLevel)
                .anyMatch(level -> level == PersonLinkLevel.PLAYER);
    }

    /** The guides for what is known at send time: club-level role, then team manager, then scorer, else parent. */
    private String guideRole(UUID personId) {
        boolean clubLevel = roleAssignmentRepository.findByPersonId(personId).stream()
                .map(RoleAssignment::getScopeType)
                .anyMatch(t -> t == ScopeType.CLUB);
        if (clubLevel) {
            return "club-manager";
        }
        if (!teamManagerAssignmentRepository.findByPersonId(personId).isEmpty()) {
            return "team-manager";
        }
        if (!scorerAssignmentRepository.findByPersonId(personId).isEmpty()) {
            return "scorer";
        }
        return "parent";
    }
}
