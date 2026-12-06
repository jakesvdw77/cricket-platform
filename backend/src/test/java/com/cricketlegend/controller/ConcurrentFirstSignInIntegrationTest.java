package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.Person;
import com.cricketlegend.repository.PersonRepository;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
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
import org.springframework.test.web.servlet.MockMvc;

/**
 * A brand-new account's first page load fires {@code /me/register} (and {@code /me/activate}) several times at once. Every call
 * must succeed and exactly one Person must exist. Deliberately NOT {@code @Transactional}: each request must commit in its own
 * transaction on its own connection, otherwise the race (and the SignInLock that closes it) is never exercised. Without the lock
 * the losers fail on {@code person_keycloak_user_id_key}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
class ConcurrentFirstSignInIntegrationTest {

    private static final int CALLERS = 6;

    @Autowired private MockMvc mockMvc;
    @Autowired private PersonRepository personRepository;

    private List<Integer> fireTogether(String sub, String email, List<String> urls) throws Exception {
        CountDownLatch ready = new CountDownLatch(urls.size());
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(urls.size());
        try {
            List<Future<Integer>> futures = new ArrayList<>();
            for (String url : urls) {
                Callable<Integer> call = () -> {
                    ready.countDown();
                    go.await();
                    return mockMvc.perform(post(url).with(SecurityMockMvcRequestPostProcessors.jwt()
                                    .jwt(b -> b.subject(sub).claim("email", email).claim("email_verified", true)
                                            .claim("given_name", "Nia").claim("family_name", "Newcomer"))))
                            .andReturn().getResponse().getStatus();
                };
                futures.add(pool.submit(call));
            }
            assertThat(ready.await(30, TimeUnit.SECONDS)).isTrue();
            go.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : futures) {
                statuses.add(f.get(60, TimeUnit.SECONDS));
            }
            return statuses;
        } finally {
            pool.shutdownNow();
        }
    }

    private void assertOnePerson(String sub, List<Integer> statuses) {
        assertThat(statuses).hasSize(CALLERS).allMatch(s -> s == 200);
        List<Person> people = personRepository.findAll().stream().filter(p -> sub.equals(p.getKeycloakUserId())).toList();
        assertThat(people).hasSize(1);
    }

    private static final int ROUNDS = 10;

    @Test
    void sixParallelRegistersForTheSameNewLoginAllSucceedAndMakeExactlyOnePerson() throws Exception {
        for (int round = 0; round < ROUNDS; round++) { // several brand-new logins: one round can win the race by luck
            String sub = "sub-" + UUID.randomUUID();
            String email = "nia-" + UUID.randomUUID() + "@example.com";

            List<Integer> statuses = fireTogether(sub, email, java.util.Collections.nCopies(CALLERS, "/api/v1/me/register"));

            assertOnePerson(sub, statuses);
        }
    }

    @Test
    void parallelActivatesAndRegistersMixedForTheSameNewLoginAllSucceedAndMakeExactlyOnePerson() throws Exception {
        List<String> urls = List.of("/api/v1/me/register", "/api/v1/me/activate", "/api/v1/me/register",
                "/api/v1/me/activate", "/api/v1/me/register", "/api/v1/me/activate");

        for (int round = 0; round < ROUNDS; round++) {
            String sub = "sub-" + UUID.randomUUID();
            String email = "nia-" + UUID.randomUUID() + "@example.com";

            assertOnePerson(sub, fireTogether(sub, email, urls));
        }
    }
}
