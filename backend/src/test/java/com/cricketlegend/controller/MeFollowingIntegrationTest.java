package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.domain.LinkGrantedVia;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.service.support.FollowInviteTokens;
import com.cricketlegend.service.support.LinkPresets;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;

/**
 * docs/specs/171 Test Plan, integration tier: followers over real HTTP and Postgres. The Following tree answers with the exact
 * documented key set and nothing contact, medical, address, note or date-of-birth shaped; the follow invitation by share link
 * (the server keeps only the hash, one identical 404 for every unusable token) and by email; the follower's token is refused
 * on every {@code /me/players/**} route; a follower sees no profile chooser card of their own beyond the Player Hub entry.
 * Not transactional (the stats seed commits), so each test removes the follower links it makes.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AbstractIntegrationTest.class)
class MeFollowingIntegrationTest extends AbstractHubStatsIntegrationTest {

    private static final List<String> FORBIDDEN_FRAGMENTS = List.of(
            "email", "phone", "address", "birth", "dob", "medical", "notes", "contact", "parent", "guardian", "personid",
            "playerprofile", "playerid", "photo", "jersey");

    private Person fan;
    private PersonLink follow;
    private PlayerProfile alice;
    private Person aliceSubject;
    private String personEmail;

    @BeforeEach
    void fixture() {
        seedHubFixture(true);
        alice = seed.alice;
        aliceSubject = personRepository.findById(alice.getPersonId()).orElseThrow();
        // give Alice private details a leak would show
        alice.setEmail("alice.private@leak.test");
        alice.setPhone("0829998888");
        alice.setAltContactName("Mum Private");
        alice.setAltContactPhone("0827776666");
        alice.setMedicalAidProvider("Discovery");
        alice.setMedicalAidMemberNumber("MED-LEAK-123");
        playerProfileRepository.save(alice);
        personEmail = "alice.person-" + UUID.randomUUID().toString().substring(0, 8) + "@leak.test";
        aliceSubject.setEmail(personEmail);
        aliceSubject.setDateOfBirth(java.time.LocalDate.of(2012, 3, 4));
        personRepository.save(aliceSubject);
        fan = acct("Fran", "Fan");
        follow = follower(fan, aliceSubject);
    }

    @AfterEach
    void removeFollowRows() {
        mine.add(parent.getId());
        for (UUID id : mine) {
            jdbc.update("delete from link_attempt where account_person_id = ?", id);
        }
        jdbc.update("delete from person_link where subject_person_id = ? and level = 'FOLLOWER'", aliceSubject.getId());
    }

    private final List<UUID> mine = new java.util.ArrayList<>();

    private Person acct(String first, String last) {
        Person p = newAccount(first, last);
        mine.add(p.getId());
        return p;
    }

    private PersonLink follower(Person account, Person subject) {
        PersonLink l = PersonLink.builder().accountPersonId(account.getId()).subjectPersonId(subject.getId()).clubId(null)
                .status(PersonLinkStatus.ACTIVE).level(PersonLinkLevel.FOLLOWER).grantedVia(LinkGrantedVia.AGENT_INVITE)
                .decidedAt(Instant.now()).build();
        LinkPresets.applyFollower(l);
        return personLinkRepository.save(l);
    }

    /** A Following read: no-store AND private (the contract of {@code /me/following/**}). */
    private String followingBody(String url, Person who) throws Exception {
        return mockMvc.perform(get(url).with(as(who))).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("private")))
                .andReturn().getResponse().getContentAsString();
    }

    private String body(String url, Person who) throws Exception {
        return mockMvc.perform(get(url).with(as(who))).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andReturn().getResponse().getContentAsString();
    }

    private void assertNothingPrivate(String what, JsonNode node, String raw) {
        for (String name : allFieldNames(node)) {
            String lower = name.toLowerCase(Locale.ROOT);
            for (String fragment : FORBIDDEN_FRAGMENTS) {
                assertThat(lower).as(what + " has a field named " + name).doesNotContain(fragment);
            }
        }
        for (String leak : List.of("alice.private@leak.test", personEmail, "0829998888", "Mum Private", "0827776666", "MED-LEAK-123",
                personEmail, "2012-03-04")) {
            assertThat(raw).as(what + " leaks " + leak).doesNotContain(leak);
        }
    }

    // ---- the Following tree ----

    @Test
    void theFollowingListHasExactlyTheDocumentedKeys() throws Exception {
        String raw = followingBody("/api/v1/me/following", fan);
        JsonNode node = json(raw);

        assertThat(node).hasSize(1);
        assertThat(keys(node.get(0))).containsExactlyInAnyOrder("linkId", "firstName", "lastName", "clubs");
        assertThat(node.get(0).get("linkId").asText()).isEqualTo(follow.getId().toString());
        assertThat(node.get(0).get("firstName").asText()).isEqualTo("Alice");
        assertThat(keys(node.get(0).get("clubs").get(0))).containsExactlyInAnyOrder("clubId", "name");
        assertThat(node.get(0).get("clubs").get(0).get("name").asText()).isEqualTo(seed.w.club().getName());
        assertNothingPrivate("following list", node, raw);
    }

    @Test
    void everyFollowingReadAnswersWithNothingContactMedicalOrBirthShapedAndNeverNamesALinkOrPerson() throws Exception {
        String base = "/api/v1/me/following/" + follow.getId();
        List<String> urls = List.of(base + "/stats", base + "/stats/innings?kind=BATTING", base + "/results",
                base + "/results/summary", base + "/results/filters");
        for (String url : urls) {
            String raw = followingBody(url, fan);
            assertNothingPrivate(url, json(raw), raw);
            assertThat(allTextValues(json(raw))).as(url).doesNotContain(fan.getId().toString(), follow.getId().toString(),
                    aliceSubject.getId().toString());
        }
        // one match result read too
        JsonNode results = json(followingBody(base + "/results", fan));
        assertThat(results.get("rows")).isNotEmpty();
        String matchId = results.get("rows").get(0).get("matchId").asText();
        String raw = followingBody(base + "/results/" + matchId, fan);
        assertNothingPrivate("result", json(raw), raw);
    }

    @Test
    void theFollowersStatsAndResultsEqualWhatTheHeldPlayersOwnReadsShow() throws Exception {
        String asContact = body("/api/v1/me/players/" + key + "/stats", parent);
        String asFollower = body("/api/v1/me/following/" + follow.getId() + "/stats", fan);
        assertThat(keys(json(asFollower))).isEqualTo(keys(json(asContact)));
        assertThat(json(asFollower)).isEqualTo(json(asContact));

        String contactResults = body("/api/v1/me/players/" + key + "/results", parent);
        String followerResults = body("/api/v1/me/following/" + follow.getId() + "/results", fan);
        assertThat(json(followerResults)).isEqualTo(json(contactResults));
    }

    @Test
    void anotherPersonsFollowAMainContactsLinkAnUnknownIdAndAnEndedFollowAreAllTheSameNotFound() throws Exception {
        Person other = acct("Olly", "Other");
        UUID ended = follower(acct("Edna", "Ended"), aliceSubject).getId();
        personLinkRepository.findById(ended).ifPresent(l -> {
            l.setStatus(PersonLinkStatus.REVOKED);
            personLinkRepository.save(l);
        });
        JsonNode first = null;
        for (UUID id : List.of(follow.getId(), link.getId(), UUID.randomUUID(), ended)) {
            Person caller = id.equals(follow.getId()) ? other : fan;
            JsonNode reply = json(mockMvc.perform(get("/api/v1/me/following/" + id + "/stats").with(as(caller)))
                    .andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString());
            ((com.fasterxml.jackson.databind.node.ObjectNode) reply).remove("instance");
            first = first == null ? reply : first;
            assertThat(reply).isEqualTo(first);
        }
        // the main contact (not a follower) has no following tree of their own
        mockMvc.perform(get("/api/v1/me/following").with(as(parent))).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/me/following/" + link.getId() + "/results").with(as(parent))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/following")).andExpect(status().isUnauthorized());
    }

    @Test
    void aFollowerIsHeldNowhereOnMePlayersAndEveryKeyTheyHoldIsANotFound() throws Exception {
        mockMvc.perform(get("/api/v1/me/players").with(as(fan))).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        for (String suffix : List.of("", "/results", "/stats", "/matches", "/polls", "/messages", "/club-info", "/fields", "/leagues")) {
            mockMvc.perform(get("/api/v1/me/players/" + follow.getId() + suffix).with(as(fan)))
                    .andExpect(status().isNotFound());
            mockMvc.perform(get("/api/v1/me/players/" + key + suffix).with(as(fan))).andExpect(status().isNotFound());
        }
        // writing
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/me/players/" + follow.getId())
                        .with(as(fan)).contentType(MediaType.APPLICATION_JSON).content("{\"isWicketKeeper\":false}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/me/players/" + follow.getId() + "/agents").with(as(fan)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"x@example.com\",\"mode\":\"ADD\"}")).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/me/players/" + follow.getId() + "/follow-invites").with(as(fan))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isNotFound());
    }

    @Test
    void aFollowerHasNoManagerOrPlatformAccessAndTheirProfileCardsAreThePlayerHubOnly() throws Exception {
        mockMvc.perform(get("/api/v1/manage/clubs/{c}/players", seed.w.club().getId()).with(as(fan))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/platform/products").with(as(fan))).andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/me/activate").with(as(fan)).contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.follows").value(1))
                .andExpect(jsonPath("$.profiles.length()").value(1))
                .andExpect(jsonPath("$.profiles[0].kind").value("MY_PLAYERS"))
                .andExpect(jsonPath("$.clubAdminClubIds.length()").value(0))
                .andExpect(jsonPath("$.platformAdmin").value(false));
        mockMvc.perform(post("/api/v1/me/activate").with(as(parent)).contentType(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.follows").value(0));
    }

    @Test
    void aFollowerStopsFollowingAndTheTreeClosesAtOnce() throws Exception {
        mockMvc.perform(delete("/api/v1/me/following/" + follow.getId()).with(as(fan))).andExpect(status().isNoContent());

        PersonLink ended = personLinkRepository.findById(follow.getId()).orElseThrow();
        assertThat(ended.getStatus()).isEqualTo(PersonLinkStatus.REVOKED);
        assertThat(ended.getRevokedByPersonId()).isEqualTo(fan.getId());
        mockMvc.perform(get("/api/v1/me/following/" + follow.getId() + "/stats").with(as(fan))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/me/following").with(as(fan))).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(delete("/api/v1/me/following/" + follow.getId()).with(as(fan))).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/me/following/" + follow.getId()).with(as(parent))).andExpect(status().isNotFound());
    }

    @Test
    void theMainContactRemovesAFollowerWithTheLinkRemoveAndItEndsAtOnce() throws Exception {
        mockMvc.perform(delete("/api/v1/me/links/" + follow.getId()).with(as(parent))).andExpect(status().isNoContent());

        assertThat(personLinkRepository.findById(follow.getId()).orElseThrow().getStatus()).isEqualTo(PersonLinkStatus.REVOKED);
        mockMvc.perform(get("/api/v1/me/following/" + follow.getId() + "/stats").with(as(fan))).andExpect(status().isNotFound());
        // a stranger cannot
        PersonLink another = follower(acct("Ann", "Another"), aliceSubject);
        Person stranger = acct("Sid", "Stranger");
        mockMvc.perform(delete("/api/v1/me/links/" + another.getId()).with(as(stranger))).andExpect(status().isNotFound());
    }

    // ---- the follow invitation by share link ----

    private JsonNode makeShareLink() throws Exception {
        return json(mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void theShareLinkShowsTheTokenOnceTheDatabaseHoldsOnlyItsHashAndAcceptingClosesIt() throws Exception {
        JsonNode made = makeShareLink();
        String token = made.get("token").asText();

        assertThat(keys(made)).contains("linkId", "token", "shareUrl", "expiresAt");
        assertThat(made.get("shareUrl").asText()).endsWith("/follow/" + token);
        PersonLink stored = personLinkRepository.findById(UUID.fromString(made.get("linkId").asText())).orElseThrow();
        assertThat(stored.getInviteTokenHash()).isEqualTo(FollowInviteTokens.hash(token)).isNotEqualTo(token);
        assertThat(stored.getInvitedEmail()).isNull();
        assertThat(stored.getClubId()).isNull();
        assertThat(stored.getLevel()).isEqualTo(PersonLinkLevel.FOLLOWER);
        assertThat(jdbc.queryForObject("select count(*) from person_link where invite_token_hash = ?", Integer.class, token)).isZero();

        Person viewer = acct("Vic", "Viewer");
        JsonNode preview = json(mockMvc.perform(get("/api/v1/me/follow-invites/" + token).with(as(viewer)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(keys(preview)).containsExactlyInAnyOrder("firstName", "clubNames");
        assertThat(preview.get("firstName").asText()).isEqualTo("Alice");

        mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/accept").with(as(viewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Alice"));
        mockMvc.perform(get("/api/v1/me/following").with(as(viewer))).andExpect(jsonPath("$.length()").value(1));
        PersonLink active = personLinkRepository.findById(stored.getId()).orElseThrow();
        assertThat(active.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        assertThat(active.getInviteTokenHash()).isNull();
        assertThat(active.isMain()).isFalse();
    }

    @Test
    void everyUnusableTokenGivesTheIdenticalNotFoundOnPreviewAcceptAndDecline() throws Exception {
        Person viewer = acct("Vic", "Viewer");
        String used = makeShareLink().get("token").asText();
        mockMvc.perform(post("/api/v1/me/follow-invites/" + used + "/accept").with(as(viewer))).andExpect(status().isOk());
        JsonNode cancelledMade = makeShareLink();
        String cancelled = cancelledMade.get("token").asText();
        mockMvc.perform(delete("/api/v1/me/links/" + cancelledMade.get("linkId").asText()).with(as(parent))).andExpect(status().isNoContent());
        String declined = makeShareLink().get("token").asText();
        mockMvc.perform(post("/api/v1/me/follow-invites/" + declined + "/decline").with(as(viewer))).andExpect(status().isNoContent());
        JsonNode expiredMade = makeShareLink();
        String expired = expiredMade.get("token").asText();
        jdbc.update("update person_link set expires_at = ? where id = ?", java.sql.Timestamp.from(Instant.now().minus(1, ChronoUnit.DAYS)),
                UUID.fromString(expiredMade.get("linkId").asText()));
        String unknown = FollowInviteTokens.generate();

        JsonNode first = null;
        for (String token : List.of(used, cancelled, declined, expired, unknown, "x")) {
            for (String raw : List.of(
                    mockMvc.perform(get("/api/v1/me/follow-invites/" + token).with(as(acct("P", "P" + token.length()))))
                            .andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString(),
                    mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/accept").with(as(acct("A", "A" + token.length()))))
                            .andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString(),
                    mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/decline").with(as(acct("D", "D" + token.length()))))
                            .andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString())) {
                JsonNode reply = json(raw);
                assertThat(reply.get("status").asInt()).isEqualTo(404);
                assertThat(reply.get("title")).isEqualTo(reply.get("title"));
                JsonNode shape = reply.deepCopy();
                ((com.fasterxml.jackson.databind.node.ObjectNode) shape).remove("instance");
                first = first == null ? shape : first;
                assertThat(shape).as("token " + token).isEqualTo(first);
            }
        }
    }

    @Test
    void thePlayersOwnLoginCannotAcceptTheirOwnInviteAndAnExistingContactCannotEither() throws Exception {
        // an existing contact: 409 and the link stays usable
        String token = makeShareLink().get("token").asText();
        mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/accept").with(as(parent))).andExpect(status().isConflict());
        Person viewer = acct("Vic", "Viewer");
        mockMvc.perform(get("/api/v1/me/follow-invites/" + token).with(as(viewer))).andExpect(status().isOk());

        // the player's own record: 400. Alice's person is given a login and a verified token
        String sub = "sub-alice-" + UUID.randomUUID();
        aliceSubject.setKeycloakUserId(sub);
        aliceSubject.setEmail("alice.login-" + UUID.randomUUID().toString().substring(0, 8) + "@example.com");
        aliceSubject.setStatus(com.cricketlegend.domain.PersonStatus.ACTIVE);
        personRepository.save(aliceSubject);
        mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/accept").with(as(aliceSubject)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anUnverifiedEmailCannotAcceptAFollowInvitation() throws Exception {
        String token = makeShareLink().get("token").asText();
        Person viewer = acct("Vic", "Viewer");

        mockMvc.perform(post("/api/v1/me/follow-invites/" + token + "/accept").with(asUnverified(viewer)))
                .andExpect(status().is4xxClientError());
        assertThat(personLinkRepository.findByAccountPersonIdAndLevelAndStatus(viewer.getId(), PersonLinkLevel.FOLLOWER,
                PersonLinkStatus.ACTIVE)).isEmpty();
    }

    // ---- inviting ----

    @Test
    void onlyTheMainContactOrTheAdultPlayerMayInviteAFollowerAndAnotherContactGets403() throws Exception {
        Person second = acct("Sec", "Contact");
        com.cricketlegend.domain.PersonLink secondLink = personLinkRepository.save(PersonLink.builder().accountPersonId(second.getId())
                .subjectPersonId(aliceSubject.getId()).clubId(seed.w.club().getId()).status(PersonLinkStatus.ACTIVE)
                .grantedVia(LinkGrantedVia.AGENT_INVITE).decidedAt(Instant.now()).build());

        mockMvc.perform(post("/api/v1/me/players/" + secondLink.getId() + "/follow-invites").with(as(second))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().is2xxSuccessful());
    }

    @Test
    void anEmailInvitationReturnsOnlyAMaskedAddressAndRefusesTheSendersOwnAndADuplicate() throws Exception {
        String reply = mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"New.Fan@example.com\"}"))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString();
        JsonNode made = json(reply);

        assertThat(reply).doesNotContain("New.Fan@example.com").doesNotContain("new.fan@example.com");
        assertThat(made.get("maskedEmail").asText()).isNotBlank();
        assertThat(made.hasNonNull("token")).isFalse();
        assertThat(made.hasNonNull("shareUrl")).isFalse();
        assertThat(personLinkRepository.findById(UUID.fromString(made.get("linkId").asText())).orElseThrow().getInvitedEmail())
                .isEqualTo("new.fan@example.com");

        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + parent.getEmail().toUpperCase(Locale.ROOT) + "\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"new.fan@example.com\"}")).andExpect(status().isConflict());
        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + fan.getEmail() + "\"}")).andExpect(status().isConflict());
    }

    @Test
    void anEmailFollowInvitationIsSeenByThatVerifiedEmailAcceptedFromTheInvitationsList() throws Exception {
        Person invitee = acct("Ida", "Invited");
        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + invitee.getEmail() + "\"}"))
                .andExpect(status().is2xxSuccessful());

        String listed = mockMvc.perform(get("/api/v1/me/invitations").with(as(invitee))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].level").value("FOLLOWER"))
                .andExpect(jsonPath("$[0].makeMain").value(false)).andReturn().getResponse().getContentAsString();
        String linkId = json(listed).get(0).get("linkId").asText();

        mockMvc.perform(post("/api/v1/me/links/" + linkId + "/accept").with(as(invitee))).andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/me/following").with(as(invitee))).andExpect(jsonPath("$.length()").value(1));
        PersonLink accepted = personLinkRepository.findById(UUID.fromString(linkId)).orElseThrow();
        assertThat(accepted.getStatus()).isEqualTo(PersonLinkStatus.ACTIVE);
        assertThat(accepted.getLevel()).isEqualTo(PersonLinkLevel.FOLLOWER);
        assertThat(accepted.isMain()).isFalse();
        assertThat(accepted.isCanSchedule() || accepted.isCanAvailability() || accepted.isCanUpdates() || accepted.isCanEditProfile()).isFalse();
        // someone else's invitation id is a 404
        mockMvc.perform(post("/api/v1/me/links/" + linkId + "/accept").with(as(acct("Zed", "Zed")))).andExpect(status().isNotFound());
    }

    @Test
    void theMainContactSeesFollowersInTheContactsListByNameAndAnInvitationByMaskedEmailButOtherContactsDoNot() throws Exception {
        mockMvc.perform(post("/api/v1/me/players/" + key + "/follow-invites").with(as(parent))
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"waiting@example.com\"}")).andExpect(status().is2xxSuccessful());

        JsonNode header = json(body("/api/v1/me/players/" + key, parent));
        List<String> levels = new java.util.ArrayList<>();
        header.get("agents").forEach(a -> levels.add(a.get("level") == null || a.get("level").isNull() ? "none" : a.get("level").asText()));
        assertThat(levels).contains("FOLLOWER");
        assertThat(header.get("agentCount").asInt()).as("followers are never counted as agents").isEqualTo(1);
        for (JsonNode agent : header.get("agents")) {
            if ("FOLLOWER".equals(agent.path("level").asText())) {
                assertThat(agent.get("maskedEmail").asText()).doesNotContain("waiting@example.com");
                assertThat(agent.get("switches").isNull()).isTrue();
            }
        }

        Person second = acct("Sec", "Contact");
        PersonLink secondLink = personLinkRepository.save(PersonLink.builder().accountPersonId(second.getId())
                .subjectPersonId(aliceSubject.getId()).clubId(seed.w.club().getId()).status(PersonLinkStatus.ACTIVE)
                .grantedVia(LinkGrantedVia.AGENT_INVITE).decidedAt(Instant.now()).build());
        JsonNode asSecond = json(body("/api/v1/me/players/" + secondLink.getId(), second));
        asSecond.get("agents").forEach(a -> assertThat(a.path("level").asText("none")).isNotEqualTo("FOLLOWER"));
    }
}
