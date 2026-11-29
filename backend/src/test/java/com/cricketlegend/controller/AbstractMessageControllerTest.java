package com.cricketlegend.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.RoleAssignmentRole;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MessageRepository;
import com.cricketlegend.support.MessageFixtures;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Shared fixtures of the docs/specs/161 controller integration tests: built-in role grants, message rows removed after each
 * test (the tests are deliberately not {@code @Transactional}, so a missing service-level transaction would show), and small
 * request helpers.
 */
abstract class AbstractMessageControllerTest extends AbstractClubInfoIntegrationTest {

    protected static final UUID MANAGER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000001");
    protected static final UUID COORDINATOR_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000002");
    protected static final UUID TEAM_MANAGER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000003");
    protected static final UUID SCORER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000004");
    protected static final UUID VIEWER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000005");

    @Autowired protected MessageRepository messageRepository;
    @Autowired protected MessageRecipientRepository recipientRepository;

    protected MessageFixtures fixtures;

    @BeforeEach
    void initMessageFixtures() {
        fixtures = new MessageFixtures(messageRepository, recipientRepository, jdbc);
    }

    @AfterEach
    void removeMessages() {
        fixtures.cleanUp();
    }

    protected Club messagingClub() {
        Club club = club("Hillcrest");
        fixtures.track(club.getId());
        return club;
    }

    /** A signed-in person holding a built-in access role at the club ({@code CLUB}) or one section. */
    protected Person grant(UUID accessRoleId, ScopeType scopeType, UUID scopeId) {
        Person person = account("Casey", "Role");
        roleAssignmentRepository.save(RoleAssignment.builder().personId(person.getId()).role(RoleAssignmentRole.CLUB_ADMIN)
                .accessRoleId(accessRoleId).scopeType(scopeType).scopeId(scopeId).build());
        return person;
    }

    protected static ObjectNode sendBody(String audienceType, UUID sectionId, UUID teamId, UUID playerId, String subject, String body) {
        ObjectNode node = JSON.createObjectNode();
        node.put("audienceType", audienceType);
        if (sectionId != null) {
            node.put("sectionId", sectionId.toString());
        }
        if (teamId != null) {
            node.put("teamId", teamId.toString());
        }
        if (playerId != null) {
            node.put("playerProfileId", playerId.toString());
        }
        if (subject != null) {
            node.put("subject", subject);
        }
        if (body != null) {
            node.put("body", body);
        }
        return node;
    }

    protected ResultActions send(Person who, UUID clubId, ObjectNode body) throws Exception {
        return mockMvc.perform(post("/api/v1/manage/clubs/{clubId}/messages", clubId)
                .with(as(who)).contentType(MediaType.APPLICATION_JSON).content(body.toString()));
    }

    protected JsonNode getJson(Person who, String path, Object... vars) throws Exception {
        return JSON.readTree(mockMvc.perform(get(path, vars).with(as(who))).andReturn().getResponse().getContentAsString());
    }

    protected static UUID idOf(Message message) {
        return message.getId();
    }
}
