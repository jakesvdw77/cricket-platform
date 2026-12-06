package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Person;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.service.EmailService;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * docs/specs/170 Test Plan: the welcome email is sent exactly once, at a login's first attach. Deliberately NOT
 * {@code @Transactional} (like ConcurrentFirstSignInIntegrationTest): each request commits on its own connection, and the
 * email goes out after commit. {@code EmailService} is mocked so the sent subject and recipient can be counted.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
class WelcomeEmailIntegrationTest {

    private static final int CALLERS = 6;

    @Autowired private MockMvc mockMvc;
    @Autowired private PersonRepository personRepository;
    @MockitoBean private EmailService emailService;

    private int register(String sub, String email) throws Exception {
        return mockMvc.perform(post("/api/v1/me/register").with(SecurityMockMvcRequestPostProcessors.jwt()
                        .jwt(b -> b.subject(sub).claim("email", email).claim("email_verified", true)
                                .claim("given_name", "Nia").claim("family_name", "Newcomer"))))
                .andReturn().getResponse().getStatus();
    }

    private Person personFor(String sub) {
        return personRepository.findAll().stream().filter(p -> sub.equals(p.getKeycloakUserId())).findFirst().orElseThrow();
    }

    private int welcomesTo(String email) {
        return (int) mockingDetails(emailService).getInvocations().stream()
                .filter(i -> i.getMethod().getName().equals("send") && email.equals(i.getArguments()[0])
                        && "Welcome to Cricket Legend".equals(i.getArguments()[2]))
                .count();
    }

    @Test
    void aNewLoginsFirstRegisterSendsExactlyOneWelcomeAndASecondSignInSendsNone() throws Exception {
        String sub = "sub-" + UUID.randomUUID();
        String email = "nia-" + UUID.randomUUID() + "@example.com";

        assertThat(register(sub, email)).isEqualTo(200);

        verify(emailService, times(1)).send(eq(email), eq("Nia"), eq("Welcome to Cricket Legend"), any());
        assertThat(personFor(sub).getWelcomeSentAt()).isNotNull();

        assertThat(register(sub, email)).isEqualTo(200);
        assertThat(register(sub, email)).isEqualTo(200);

        assertThat(welcomesTo(email)).isEqualTo(1);
    }

    @Test
    void sixParallelFirstRequestsStillSendOneWelcome() throws Exception {
        for (int round = 0; round < 5; round++) {
            String sub = "sub-" + UUID.randomUUID();
            String email = "nia-" + UUID.randomUUID() + "@example.com";
            CountDownLatch ready = new CountDownLatch(CALLERS);
            CountDownLatch go = new CountDownLatch(1);
            ExecutorService pool = Executors.newFixedThreadPool(CALLERS);
            try {
                List<Future<Integer>> futures = new ArrayList<>();
                for (int i = 0; i < CALLERS; i++) {
                    futures.add(pool.submit(() -> {
                        ready.countDown();
                        go.await();
                        return register(sub, email);
                    }));
                }
                assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                for (Future<Integer> f : futures) {
                    assertThat(f.get(60, TimeUnit.SECONDS)).isEqualTo(200);
                }
            } finally {
                pool.shutdownNow();
            }

            assertThat(welcomesTo(email)).isEqualTo(1);
        }
    }

    @Test
    void aMailFailureDoesNotFailTheSignInAndNothingRetries() throws Exception {
        String sub = "sub-" + UUID.randomUUID();
        String email = "nia-" + UUID.randomUUID() + "@example.com";
        org.mockito.Mockito.doThrow(new IllegalStateException("smtp down")).when(emailService).send(any(), any(), any(), any());

        assertThat(register(sub, email)).isEqualTo(200);
        assertThat(register(sub, email)).isEqualTo(200);

        assertThat(welcomesTo(email)).isEqualTo(1); // attempted once, never retried
        assertThat(personFor(sub).getWelcomeSentAt()).isNotNull();
    }

    @Test
    void aPersonWhoAlreadyHasWelcomeSentAtIsNeverWelcomed() throws Exception {
        String sub = "sub-" + UUID.randomUUID();
        String email = "nia-" + UUID.randomUUID() + "@example.com";
        personRepository.save(Person.builder().firstName("Old").lastName("Timer").email(email)
                .welcomeSentAt(java.time.Instant.parse("2026-01-01T00:00:00Z")).build());

        // bridging by email binds the login to the existing person; they were welcomed before
        assertThat(mockMvc.perform(post("/api/v1/me/activate").with(SecurityMockMvcRequestPostProcessors.jwt()
                        .jwt(b -> b.subject(sub).claim("email", email).claim("email_verified", true))))
                .andReturn().getResponse().getStatus()).isEqualTo(200);

        assertThat(personFor(sub).getFirstName()).isEqualTo("Old");
        verify(emailService, never()).send(eq(email), any(), any(), any());
    }

    @Test
    void anExistingPersonBridgedByEmailForTheFirstTimeIsWelcomedOnce() throws Exception {
        String sub = "sub-" + UUID.randomUUID();
        String email = "nia-" + UUID.randomUUID() + "@example.com";
        personRepository.save(Person.builder().firstName("Bri").lastName("Dge").email(email).build());

        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/v1/me/activate").with(SecurityMockMvcRequestPostProcessors.jwt()
                    .jwt(b -> b.subject(sub).claim("email", email).claim("email_verified", true))));
        }

        assertThat(welcomesTo(email)).isEqualTo(1);
        assertThat(Collections.singletonList(personFor(sub).getWelcomeSentAt())).doesNotContainNull();
    }
}
