package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/168 Test Plan: {@code /api/v1/me/consent} through real HTTP and real Postgres with {@code app.consent.enabled=true}:
 * required then accepted, idempotent POST, 400 cases, a new version asks again, a caller sees and writes only their own
 * acceptance, suspended 403, 401, the exact JSON key sets, the text from the files, and Cache-Control private, no-store.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@TestPropertySource(properties = "app.consent.enabled=true")
@Transactional
class MeConsentIntegrationTest extends AbstractLinkIntegrationTest {

    private static final String URL = "/api/v1/me/consent";
    private static final String GOOD = "{\"version\":\"1\",\"termsAccepted\":true,\"nameVisibilityAccepted\":true}";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private static Set<String> keys(JsonNode node) {
        Set<String> out = new TreeSet<>();
        node.fieldNames().forEachRemaining(out::add);
        return out;
    }

    private JsonNode read(Person who) throws Exception {
        return objectMapper.readTree(mockMvc.perform(get(URL).with(as(who))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private JsonNode accept(Person who, String body) throws Exception {
        return objectMapper.readTree(mockMvc.perform(post(URL).with(as(who)).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private int rows(Person who) {
        return jdbc.queryForObject("select count(*) from consent_acceptance where person_id = ?", Integer.class, who.getId());
    }

    @Test
    void aNewCallerIsAskedWithTheDocumentFromTheTextFiles() throws Exception {
        Person pat = account("Pat", "One");

        JsonNode node = read(pat);

        assertThat(node.get("required").asBoolean()).isTrue();
        assertThat(node.get("personKnown").asBoolean()).isTrue();
        assertThat(keys(node)).containsExactly("document", "personKnown", "required");
        JsonNode doc = node.get("document");
        assertThat(keys(doc)).containsExactly("bodyMarkdown", "checkboxes", "key", "title", "version");
        assertThat(doc.get("key").asText()).isEqualTo("PLATFORM_TERMS");
        assertThat(doc.get("version").asText()).isEqualTo("1");
        String md = new String(new ClassPathResource("consent/platform-terms-v1.md").getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(doc.get("bodyMarkdown").asText()).isEqualTo(md);
        JsonNode meta = objectMapper.readTree(new ClassPathResource("consent/platform-terms-v1.json").getInputStream());
        assertThat(doc.get("title").asText()).isEqualTo(meta.get("title").asText());
        assertThat(doc.get("checkboxes")).hasSize(2);
        for (int i = 0; i < 2; i++) {
            JsonNode box = doc.get("checkboxes").get(i);
            assertThat(keys(box)).containsExactly("id", "label");
            assertThat(box.get("id").asText()).isEqualTo(meta.get("checkboxes").get(i).get("id").asText());
            assertThat(box.get("label").asText()).isEqualTo(meta.get("checkboxes").get(i).get("label").asText());
        }
        assertThat(doc.get("checkboxes").get(0).get("id").asText()).isEqualTo("terms");
        assertThat(doc.get("checkboxes").get(1).get("id").asText()).isEqualTo("nameVisibility");
    }

    @Test
    void acceptingStoresTheRecordAndTheNextReadIsNotRequired() throws Exception {
        Person pat = account("Pat", "One");

        JsonNode saved = accept(pat, GOOD);

        assertThat(keys(saved)).containsExactly("acceptedAt", "documentKey", "nameVisibilityAccepted", "termsAccepted", "version");
        assertThat(saved.get("documentKey").asText()).isEqualTo("PLATFORM_TERMS");
        assertThat(saved.get("version").asText()).isEqualTo("1");
        assertThat(saved.get("termsAccepted").asBoolean()).isTrue();
        assertThat(saved.get("nameVisibilityAccepted").asBoolean()).isTrue();
        assertThat(saved.get("acceptedAt").asText()).isNotBlank();
        assertThat(rows(pat)).isEqualTo(1);

        JsonNode after = read(pat);
        assertThat(after.get("required").asBoolean()).isFalse();
        assertThat(after.get("document").isNull()).isTrue();
    }

    @Test
    void postingTwiceIsIdempotentAndReturnsTheFirstRecord() throws Exception {
        Person pat = account("Pat", "One");

        JsonNode first = accept(pat, GOOD);
        JsonNode second = accept(pat, GOOD);

        assertThat(second).isEqualTo(first);
        assertThat(rows(pat)).isEqualTo(1);
    }

    @Test
    void aVersionThatIsNotCurrentOrAMissingTickIs400AndStoresNothing() throws Exception {
        Person pat = account("Pat", "One");
        String[] bad = {
            "{\"version\":\"0\",\"termsAccepted\":true,\"nameVisibilityAccepted\":true}",
            "{\"version\":\"2\",\"termsAccepted\":true,\"nameVisibilityAccepted\":true}",
            "{\"termsAccepted\":true,\"nameVisibilityAccepted\":true}",
            "{\"version\":\"1\",\"termsAccepted\":false,\"nameVisibilityAccepted\":true}",
            "{\"version\":\"1\",\"termsAccepted\":true,\"nameVisibilityAccepted\":false}",
            "{\"version\":\"1\"}"
        };
        for (String body : bad) {
            mockMvc.perform(post(URL).with(as(pat)).contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        assertThat(rows(pat)).isZero();
        assertThat(read(pat).get("required").asBoolean()).isTrue();
    }

    @Test
    void aNewVersionAsksAgainWhileAnOldVersionRecordRemains() throws Exception {
        Person pat = account("Pat", "One");
        personRepository.flush();
        // a record of an earlier version only
        jdbc.update("insert into consent_acceptance (person_id, document_key, document_version, terms_accepted, name_visibility_accepted) "
                + "values (?, 'PLATFORM_TERMS', '0', true, true)", pat.getId());

        assertThat(read(pat).get("required").asBoolean()).isTrue();
        accept(pat, GOOD);
        assertThat(read(pat).get("required").asBoolean()).isFalse();
        assertThat(rows(pat)).isEqualTo(2);
    }

    @Test
    void aCallerSeesAndWritesOnlyTheirOwnAcceptance() throws Exception {
        Person pat = account("Pat", "One");
        Person sam = account("Sam", "Two");

        accept(pat, GOOD);

        assertThat(read(sam).get("required").asBoolean()).isTrue();
        assertThat(rows(sam)).isZero();
        accept(sam, GOOD);
        assertThat(rows(pat)).isEqualTo(1);
        assertThat(rows(sam)).isEqualTo(1);
    }

    @Test
    void aCallerWithNoPersonIsNotRequiredOnReadAndNotFoundOnWrite() throws Exception {
        Person ghost = Person.builder().firstName("No").lastName("Person").email("ghost@example.com").keycloakUserId("kc-ghost")
                .status(PersonStatus.ACTIVE).build(); // never saved

        JsonNode node = read(ghost);
        assertThat(node.get("required").asBoolean()).isFalse();
        assertThat(node.get("personKnown").asBoolean()).isFalse();
        assertThat(node.get("document").isNull()).isTrue();
        mockMvc.perform(post(URL).with(as(ghost)).contentType(MediaType.APPLICATION_JSON).content(GOOD))
                .andExpect(status().isNotFound());
    }

    @Test
    void aSuspendedPersonIs403OnBothRoutes() throws Exception {
        Person pat = account("Pat", "One");
        pat.setStatus(PersonStatus.SUSPENDED);
        personRepository.save(pat);

        mockMvc.perform(get(URL).with(as(pat))).andExpect(status().isForbidden());
        mockMvc.perform(post(URL).with(as(pat)).contentType(MediaType.APPLICATION_JSON).content(GOOD)).andExpect(status().isForbidden());
        assertThat(rows(pat)).isZero();
    }

    @Test
    void withoutALoginBothRoutesAre401() throws Exception {
        mockMvc.perform(get(URL)).andExpect(status().isUnauthorized());
        mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(GOOD)).andExpect(status().isUnauthorized());
    }

    @Test
    void everyResponseIsPrivateNoStore() throws Exception {
        Person pat = account("Pat", "One");

        mockMvc.perform(get(URL).with(as(pat))).andExpect(header().string("Cache-Control", "no-store, private"));
        mockMvc.perform(post(URL).with(as(pat)).contentType(MediaType.APPLICATION_JSON).content(GOOD))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store, private"));
        mockMvc.perform(get(URL).with(as(pat))).andExpect(jsonPath("$.required").value(false));
    }
}
