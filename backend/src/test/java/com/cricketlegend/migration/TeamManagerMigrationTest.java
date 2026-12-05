package com.cricketlegend.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;
import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.database.Database;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * docs/specs/164 Test Plan, migration tier: {@code 075-team-manager-assignment.sql} (the scope CHECK, the unique index over
 * the scope, the cascade from a deleted match, and {@code club_profile.team_manager_access_hours} with its 1 to 168 check)
 * and {@code 076-match-side-bowling-plan.sql} (position, overs and note limits, one row per player, the cascade from the
 * side). The whole changelog is applied to a raw Testcontainers Postgres, and every rejected insert is run in autocommit
 * so it cannot poison a shared transaction.
 */
@Testcontainers
class TeamManagerMigrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    private static Connection connection;

    private UUID club;
    private UUID season;
    private UUID section;
    private UUID team;
    private UUID otherTeam;
    private UUID person;
    private UUID otherPerson;
    private UUID league;
    private UUID leagueSeason;
    private UUID match;

    @BeforeAll
    static void migrate() throws Exception {
        connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        connection.setAutoCommit(true);
        Database database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
        new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database)
                .update(new Contexts(), new LabelExpression());
        connection.setAutoCommit(true);
    }

    private void seed() throws SQLException {
        club = insert("insert into club (id, name, slug, status) values (?, 'Riverside', '%s', 'ACTIVE')".formatted(UUID.randomUUID()));
        season = insert("insert into season (id, club_id, label, start_date, end_date) values (?, '%s', 'S', '2031-01-01', '2031-12-31')".formatted(club));
        section = insert("insert into section (id, club_id, name) values (?, '%s', 'Seniors')".formatted(club));
        team = insert("insert into team (id, club_id, section_id, name) values (?, '%s', '%s', '1st XI')".formatted(club, section));
        otherTeam = insert("insert into team (id, club_id, section_id, name) values (?, '%s', '%s', '2nd XI')".formatted(club, section));
        person = insert("insert into person (id, first_name, last_name, email) values (?, 'Pat', 'One', '%s@example.com')".formatted(UUID.randomUUID()));
        otherPerson = insert("insert into person (id, first_name, last_name, email) values (?, 'Sam', 'Two', '%s@example.com')".formatted(UUID.randomUUID()));
        league = insert("insert into league (id, club_id, name) values (?, '%s', 'Premier')".formatted(club));
        leagueSeason = insert("insert into league_season (id, league_id, season_id, start_date, end_date) values (?, '%s', '%s', '2031-02-01', '2031-09-30')".formatted(league, season));
        match = insert("insert into match (id, club_id, home_team_id, away_team_name, season_id, match_date) values (?, '%s', '%s', 'Occasionals', '%s', now())".formatted(club, team, season));
    }

    // ------------------------------------------------------------------ 075 scope check

    private void assignment(UUID personId, UUID teamId, String kind, UUID seasonId, UUID leagueSeasonId, UUID matchId) throws SQLException {
        exec("insert into team_manager_assignment (club_id, person_id, team_id, kind, season_id, league_season_id, match_id) values ("
                + lit(club) + ", " + lit(personId) + ", " + lit(teamId) + ", '" + kind + "', " + lit(seasonId) + ", " + lit(leagueSeasonId)
                + ", " + lit(matchId) + ")");
    }

    @Test
    void theScopeCheckAcceptsEachKindWithItsOwnScopeAndRefusesEveryOtherCombination() throws Exception {
        seed();

        assignment(person, team, "SEASON", season, null, null);
        assignment(person, team, "LEAGUE", null, leagueSeason, null);
        assignment(person, team, "MATCH", null, null, match);

        assertThatThrownBy(() -> assignment(otherPerson, team, "SEASON", null, null, null)).isInstanceOf(SQLException.class); // no scope
        assertThatThrownBy(() -> assignment(otherPerson, team, "SEASON", season, null, match)).isInstanceOf(SQLException.class); // two scopes
        assertThatThrownBy(() -> assignment(otherPerson, team, "SEASON", null, leagueSeason, null)).isInstanceOf(SQLException.class); // wrong scope
        assertThatThrownBy(() -> assignment(otherPerson, team, "LEAGUE", season, null, null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> assignment(otherPerson, team, "LEAGUE", season, leagueSeason, null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> assignment(otherPerson, team, "MATCH", season, null, match)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> assignment(otherPerson, team, "MATCH", null, null, null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> assignment(otherPerson, team, "OTHER", season, null, null)).isInstanceOf(SQLException.class);
        assertThat(count("select count(*) from team_manager_assignment where club_id = " + lit(club))).isEqualTo(3);
    }

    @Test
    void theUniqueIndexRefusesTheSamePersonTeamAndScopeTwiceButAllowsEveryOtherVariation() throws Exception {
        seed();
        UUID secondMatch = insert("insert into match (id, club_id, home_team_id, away_team_name, season_id, match_date) values (?, '%s', '%s', 'X', '%s', now())".formatted(club, team, season));
        assignment(person, team, "MATCH", null, null, match);

        assertThatThrownBy(() -> assignment(person, team, "MATCH", null, null, match)).isInstanceOf(SQLException.class);
        assignment(person, team, "MATCH", null, null, secondMatch); // another match
        assignment(otherPerson, team, "MATCH", null, null, match); // another person
        assignment(person, otherTeam, "MATCH", null, null, match); // another team (a derby)
        assignment(person, team, "SEASON", season, null, null);
        assertThatThrownBy(() -> assignment(person, team, "SEASON", season, null, null)).isInstanceOf(SQLException.class);
        assignment(person, team, "LEAGUE", null, leagueSeason, null);
        assertThatThrownBy(() -> assignment(person, team, "LEAGUE", null, leagueSeason, null)).isInstanceOf(SQLException.class);
    }

    @Test
    void deletingAMatchRemovesItsAssignmentsOnlyAndTheRowsKeepTheirDefaults() throws Exception {
        seed();
        assignment(person, team, "MATCH", null, null, match);
        assignment(person, team, "SEASON", season, null, null);

        exec("delete from match where id = " + lit(match));

        assertThat(count("select count(*) from team_manager_assignment where match_id is not null and club_id = " + lit(club))).isZero();
        assertThat(count("select count(*) from team_manager_assignment where kind = 'SEASON' and club_id = " + lit(club))).isEqualTo(1);
        assertThat(count("select count(*) from team_manager_assignment where created_at is not null and notes is null "
                + "and invitation_sent_at is null and id is not null and club_id = " + lit(club))).isEqualTo(1);
    }

    @Test
    void anAssignmentNeedsARealClubPersonAndTeam() throws Exception {
        seed();

        assertThatThrownBy(() -> exec("insert into team_manager_assignment (club_id, person_id, team_id, kind, season_id) values ("
                + lit(UUID.randomUUID()) + ", " + lit(person) + ", " + lit(team) + ", 'SEASON', " + lit(season) + ")"))
                .isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("insert into team_manager_assignment (club_id, person_id, team_id, kind, season_id) values ("
                + lit(club) + ", " + lit(UUID.randomUUID()) + ", " + lit(team) + ", 'SEASON', " + lit(season) + ")"))
                .isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("insert into team_manager_assignment (club_id, person_id, team_id, kind, season_id) values ("
                + lit(club) + ", " + lit(person) + ", " + lit(UUID.randomUUID()) + ", 'SEASON', " + lit(season) + ")"))
                .isInstanceOf(SQLException.class);
    }

    // ------------------------------------------------------------------ 075 access hours

    @Test
    void theClubAccessHoursDefaultTo24AndAcceptOnlyOneToOneHundredAndSixtyEight() throws Exception {
        seed();
        exec("insert into club_profile (club_id) values (" + lit(club) + ")");

        assertThat(count("select team_manager_access_hours from club_profile where club_id = " + lit(club))).isEqualTo(24);
        exec("update club_profile set team_manager_access_hours = 1 where club_id = " + lit(club));
        exec("update club_profile set team_manager_access_hours = 168 where club_id = " + lit(club));
        assertThatThrownBy(() -> exec("update club_profile set team_manager_access_hours = 0 where club_id = " + lit(club)))
                .isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("update club_profile set team_manager_access_hours = 169 where club_id = " + lit(club)))
                .isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("update club_profile set team_manager_access_hours = null where club_id = " + lit(club)))
                .isInstanceOf(SQLException.class);
        assertThat(count("select team_manager_access_hours from club_profile where club_id = " + lit(club))).isEqualTo(168);
    }

    // ------------------------------------------------------------------ 076 bowling plan

    private UUID player(String name) throws SQLException {
        UUID p = insert("insert into person (id, first_name, last_name, email) values (?, '%s', 'Player', '%s@example.com')".formatted(name, UUID.randomUUID()));
        return insert("insert into player_profile (id, person_id, club_id) values (?, '%s', '%s')".formatted(p, club));
    }

    private void plan(UUID side, int position, UUID player, String overs, String note) throws SQLException {
        exec("insert into match_side_bowling_plan (match_side_id, position, player_id, planned_overs, note) values ("
                + lit(side) + ", " + position + ", " + lit(player) + ", " + overs + ", " + (note == null ? "null" : "'" + note + "'") + ")");
    }

    @Test
    void theBowlingPlanAcceptsPositionsOneToElevenOversOneToFiftyAndANoteOfEightyCharacters() throws Exception {
        seed();
        UUID side = insert("insert into match_side (id, match_id, team_id) values (?, '%s', '%s')".formatted(match, team));
        UUID a = player("Ann");
        UUID b = player("Bob");

        plan(side, 1, a, "1", "x".repeat(80));
        plan(side, 11, b, "50", null);
        plan(side, 5, player("Cal"), "null", null); // overs and note are optional

        assertThat(count("select count(*) from match_side_bowling_plan where match_side_id = " + lit(side))).isEqualTo(3);
    }

    @Test
    void theBowlingPlanRefusesBadPositionsOversNoteAndDuplicates() throws Exception {
        seed();
        UUID side = insert("insert into match_side (id, match_id, team_id) values (?, '%s', '%s')".formatted(match, team));
        UUID a = player("Ann");
        UUID b = player("Bob");
        plan(side, 1, a, "4", "Opens");

        assertThatThrownBy(() -> plan(side, 0, b, "4", null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> plan(side, 12, b, "4", null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> plan(side, 2, b, "0", null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> plan(side, 2, b, "51", null)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> plan(side, 2, b, "4", "x".repeat(81))).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> plan(side, 1, b, "4", null)).isInstanceOf(SQLException.class); // position taken
        assertThatThrownBy(() -> plan(side, 2, a, "4", null)).isInstanceOf(SQLException.class); // one row per player
        assertThatThrownBy(() -> plan(side, 2, UUID.randomUUID(), "4", null)).isInstanceOf(SQLException.class); // real player
        assertThatThrownBy(() -> plan(UUID.randomUUID(), 2, b, "4", null)).isInstanceOf(SQLException.class); // real side
        assertThat(count("select count(*) from match_side_bowling_plan where match_side_id = " + lit(side))).isEqualTo(1);
    }

    @Test
    void thePlanOfOnePlayerMayRepeatOnAnotherSideAndDeletingTheSideRemovesItsPlan() throws Exception {
        seed();
        UUID side = insert("insert into match_side (id, match_id, team_id) values (?, '%s', '%s')".formatted(match, team));
        UUID match2 = insert("insert into match (id, club_id, home_team_id, away_team_name, season_id, match_date) values (?, '%s', '%s', 'X', '%s', now())".formatted(club, team, season));
        UUID side2 = insert("insert into match_side (id, match_id, team_id) values (?, '%s', '%s')".formatted(match2, team));
        UUID a = player("Ann");
        plan(side, 1, a, "4", null);
        plan(side2, 1, a, "4", null);

        exec("delete from match_side where id = " + lit(side));

        assertThat(count("select count(*) from match_side_bowling_plan where match_side_id = " + lit(side))).isZero();
        assertThat(count("select count(*) from match_side_bowling_plan where match_side_id = " + lit(side2))).isEqualTo(1);
    }

    // ------------------------------------------------------------------ helpers

    private static String lit(UUID id) {
        return id == null ? "null" : "'" + id + "'";
    }

    private static void exec(String sql) throws SQLException {
        try (Statement s = connection.createStatement()) {
            s.executeUpdate(sql);
        }
    }

    private static int count(String sql) throws SQLException {
        try (Statement s = connection.createStatement(); ResultSet r = s.executeQuery(sql)) {
            r.next();
            return r.getInt(1);
        }
    }

    /** Runs an insert whose first bind is a fresh id (written as {@code ?} in the SQL) and returns that id. */
    private static UUID insert(String sql) throws SQLException {
        UUID id = UUID.randomUUID();
        exec(sql.replaceFirst("\\?", "'" + id + "'"));
        return id;
    }
}
