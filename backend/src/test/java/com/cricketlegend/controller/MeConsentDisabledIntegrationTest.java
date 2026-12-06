package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Person;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** docs/specs/168 rollout: with the setting at its default (off) nobody is ever required to accept. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
@Transactional
class MeConsentDisabledIntegrationTest extends AbstractLinkIntegrationTest {

    @Autowired private MockMvc mockMvc;

    @Test
    void whenSwitchedOffTheReadIsNotRequiredWithNoDocument() throws Exception {
        Person pat = account("Pat", "One");

        mockMvc.perform(get("/api/v1/me/consent").with(as(pat))).andExpect(status().isOk())
                .andExpect(jsonPath("$.required").value(false)).andExpect(jsonPath("$.personKnown").value(true)).andExpect(jsonPath("$.document").doesNotExist());
        assertThat(pat.getId()).isNotNull();
    }
}
