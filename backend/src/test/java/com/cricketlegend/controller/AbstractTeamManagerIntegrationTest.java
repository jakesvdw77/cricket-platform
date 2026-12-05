package com.cricketlegend.controller;

import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayingRole;
import com.cricketlegend.domain.RoleAssignment;
import com.cricketlegend.domain.RoleAssignmentRole;
import com.cricketlegend.domain.ScopeType;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.MatchSidePlayerRepository;
import com.cricketlegend.repository.MatchSideRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Shared fixture of the docs/specs/164 integration tests: one club with a section, two teams and a current season, a few
 * players with contact numbers, and helpers to assign people. Every helper makes unique data, and the tests that extend
 * this are {@code @Transactional}, so nothing outlives a test.
 */
public abstract class AbstractTeamManagerIntegrationTest extends AbstractLinkIntegrationTest {

    /** The built-in access roles of migration 064. */
    protected static final UUID MANAGER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000001");
    protected static final UUID COORDINATOR_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000002");
    protected static final UUID TEAM_MANAGER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000003");
    protected static final UUID SCORER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000004");
    protected static final UUID VIEWER_ROLE = UUID.fromString("00000000-0000-4000-a000-000000000005");

    @Autowired protected MockMvc mockMvc;
    @Autowired protected ObjectMapper objectMapper;
    @Autowired protected JdbcTemplate jdbc;
    @Autowired protected MatchSideRepository sideRepository;
    @Autowired protected MatchSidePlayerRepository sidePlayerRepository;
    @Autowired protected TeamManagerAssignmentRepository assignmentRepository;
    @Autowired protected ClubProfileRepository clubProfileRepository;

    /** One club: a section, our team, an opposing club team, and a season running from 60 days ago to 60 days ahead. */
    protected record World(Club club, Section section, Team team, Team opposition, Season season) {}

    protected World world() {
        Club club = club("Hillcrest");
        Section section = section(club, "Seniors");
        Season season = seasonRepository.save(Season.builder().clubId(club.getId()).label(unique("S"))
                .startDate(LocalDate.now().minusDays(60)).endDate(LocalDate.now().plusDays(60)).active(true).build());
        return new World(club, section, team(club, section, "1st XI"), team(club, section, "2nd XI"), season);
    }

    protected Team team(Club club, Section section, String name) {
        return teamRepository.save(Team.builder().clubId(club.getId()).sectionId(section.getId()).name(name).active(true).build());
    }

    protected static Instant hoursFromNow(long hours) {
        return Instant.now().plus(Duration.ofHours(hours));
    }

    /** A match of our team (home) against free-text "Occasionals". */
    protected Match match(World w, Instant when) {
        return matchRepository.save(Match.builder().clubId(w.club().getId()).homeTeamId(w.team().getId())
                .awayTeamName("Occasionals").seasonId(w.season().getId()).matchDate(when).venue("The Oval").active(true).build());
    }

    protected Match cancelled(World w, Instant when) {
        Match m = match(w, when);
        m.setActive(false);
        return matchRepository.save(m);
    }

    /** A player: a person with the date of birth and a profile holding the given contact details. */
    protected PlayerProfile player(World w, String first, String last, LocalDate dob, String phone, String altName, String altPhone,
            Integer shirt) {
        Person person = personRepository.save(Person.builder().firstName(first).lastName(last).dateOfBirth(dob)
                .email(unique(first.toLowerCase()) + "@private.test").build());
        return playerProfileRepository.save(PlayerProfile.builder().personId(person.getId()).clubId(w.club().getId())
                .email(unique("contact") + "@private.test").phone(phone).altContactName(altName).altContactPhone(altPhone)
                .medicalAidProvider("Discovery").medicalAidMemberNumber("MED-SECRET-" + first).jerseyNumber(shirt)
                .photoUrl("https://img.example.com/" + first + ".png").active(true).build());
    }

    protected PlayerProfile adult(World w, String first, String last, String phone, Integer shirt) {
        return player(w, first, last, LocalDate.of(1990, 5, 5), phone, null, null, shirt);
    }

    protected PlayerProfile junior(World w, String first, String last, String parentPhone, String guardianName, String guardianPhone) {
        return player(w, first, last, LocalDate.now().minusYears(12), parentPhone, guardianName, guardianPhone, null);
    }

    protected void squad(World w, Team team, PlayerProfile... players) {
        for (PlayerProfile p : players) {
            squadMemberRepository.save(TeamSquadMember.builder().teamId(team.getId()).seasonId(w.season().getId())
                    .playerProfileId(p.getId()).build());
        }
    }

    /** A saved side of our team with the XI in the order given (positions 1 to n). */
    protected MatchSide side(Match match, Team team, boolean announced, boolean showBattingOrder, PlayerProfile... xi) {
        MatchSide side = sideRepository.save(MatchSide.builder().matchId(match.getId()).teamId(team.getId()).announced(announced)
                .showBattingOrder(showBattingOrder).build());
        for (int i = 0; i < xi.length; i++) {
            sidePlayerRepository.save(MatchSidePlayer.builder().matchSideId(side.getId()).playerProfileId(xi[i].getId())
                    .battingOrder(i + 1).role(PlayingRole.BATSMAN).build());
        }
        return side;
    }

    protected TeamManagerAssignment assignMatch(World w, Person who, Match match) {
        return assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(who.getId())
                .teamId(w.team().getId()).kind(TeamManagerKind.MATCH).matchId(match.getId()).build());
    }

    protected TeamManagerAssignment assignSeason(World w, Person who) {
        return assignmentRepository.save(TeamManagerAssignment.builder().clubId(w.club().getId()).personId(who.getId())
                .teamId(w.team().getId()).kind(TeamManagerKind.SEASON).seasonId(w.season().getId()).build());
    }

    /** A logged-in account holding the given built-in access role at the club (or one section). */
    protected Person withRole(UUID accessRoleId, ScopeType scope, UUID scopeId) {
        Person person = account("Casey", "Role");
        roleAssignmentRepository.save(RoleAssignment.builder().personId(person.getId()).role(RoleAssignmentRole.CLUB_ADMIN)
                .accessRoleId(accessRoleId).scopeType(scope).scopeId(scopeId).build());
        return person;
    }

    protected void clubHours(World w, int hours) {
        com.cricketlegend.domain.ClubProfile profile = clubProfileRepository.findById(w.club().getId())
                .orElseGet(() -> com.cricketlegend.domain.ClubProfile.builder().clubId(w.club().getId()).build());
        profile.setTeamManagerAccessHours(hours);
        clubProfileRepository.save(profile);
    }

    protected JsonNode json(String body) throws Exception {
        return objectMapper.readTree(body);
    }

    protected static Set<String> keys(JsonNode node) {
        Set<String> out = new TreeSet<>();
        node.fieldNames().forEachRemaining(out::add);
        return out;
    }

    /** Every field name, at any depth. */
    protected static Set<String> allFieldNames(JsonNode node) {
        Set<String> names = new TreeSet<>();
        collectNames(node, names);
        return names;
    }

    private static void collectNames(JsonNode node, Set<String> names) {
        if (node.isObject()) {
            node.fields().forEachRemaining(e -> {
                names.add(e.getKey());
                collectNames(e.getValue(), names);
            });
        } else if (node.isArray()) {
            node.forEach(child -> collectNames(child, names));
        }
    }

    /** Every text value, at any depth. */
    protected static Set<String> allTextValues(JsonNode node) {
        Set<String> values = new TreeSet<>();
        collectText(node, values);
        return values;
    }

    private static void collectText(JsonNode node, Set<String> values) {
        if (node.isTextual()) {
            values.add(node.asText());
        } else if (node.isContainerNode()) {
            node.forEach(child -> collectText(child, values));
        }
    }
}
