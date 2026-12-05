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
 * docs/specs/165 Test Plan, migration tier: {@code 077-scorer-assignment.sql} applies on top of 075 and 076 data, the
 * unique (person, match) constraint refuses a duplicate, deleting a match removes its assignments, the foreign keys to club,
 * match and person hold, and 164's {@code team_manager_assignment} rows are untouched. The whole changelog is applied to a raw
 * Testcontainers Postgres and every rejected insert runs in autocommit so it cannot poison a shared transaction.
 */
@Testcontainers
class ScorerMigrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    private static Connection connection;

    private UUID club;
    private UUID team;
    private UUID person;
    private UUID otherPerson;
    private UUID match;
    private UUID season;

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
        UUID section = insert("insert into section (id, club_id, name) values (?, '%s', 'Seniors')".formatted(club));
        team = insert("insert into team (id, club_id, section_id, name) values (?, '%s', '%s', '1st XI')".formatted(club, section));
        person = insert("insert into person (id, first_name, last_name, email) values (?, 'Pat', 'One', '%s@example.com')".formatted(UUID.randomUUID()));
        otherPerson = insert("insert into person (id, first_name, last_name, email) values (?, 'Sam', 'Two', '%s@example.com')".formatted(UUID.randomUUID()));
        match = newMatch();
    }

    private UUID newMatch() throws SQLException {
        return insert("insert into match (id, club_id, home_team_id, away_team_name, season_id, match_date) values (?, '%s', '%s', 'Occasionals', '%s', now())".formatted(club, team, season));
    }

    private void scorer(UUID clubId, UUID matchId, UUID personId) throws SQLException {
        exec("insert into scorer_assignment (club_id, match_id, person_id) values (" + lit(clubId) + ", " + lit(matchId) + ", " + lit(personId) + ")");
    }

    @Test
    void anAssignmentTakesItsDefaultsAndHoldsNoTeamOrNotesColumn() throws Exception {
        seed();
        scorer(club, match, person);

        assertThat(count("select count(*) from scorer_assignment where id is not null and created_at is not null "
                + "and invitation_sent_at is null and granted_by_person_id is null and club_id = " + lit(club))).isEqualTo(1);
        assertThat(count("select count(*) from information_schema.columns where table_name = 'scorer_assignment' "
                + "and column_name in ('team_id', 'notes', 'kind')")).isZero();
    }

    @Test
    void theUniquePersonAndMatchConstraintRefusesADuplicateButAllowsEveryOtherVariation() throws Exception {
        seed();
        UUID secondMatch = newMatch();
        scorer(club, match, person);

        assertThatThrownBy(() -> scorer(club, match, person)).isInstanceOf(SQLException.class);
        scorer(club, secondMatch, person); // another match
        scorer(club, match, otherPerson); // several scorers on one match
        assertThat(count("select count(*) from scorer_assignment where club_id = " + lit(club))).isEqualTo(3);
    }

    @Test
    void deletingAMatchRemovesItsAssignmentsOnly() throws Exception {
        seed();
        UUID secondMatch = newMatch();
        scorer(club, match, person);
        scorer(club, match, otherPerson);
        scorer(club, secondMatch, person);

        exec("delete from match where id = " + lit(match));

        assertThat(count("select count(*) from scorer_assignment where match_id = " + lit(match))).isZero();
        assertThat(count("select count(*) from scorer_assignment where match_id = " + lit(secondMatch))).isEqualTo(1);
    }

    @Test
    void anAssignmentNeedsARealClubMatchPersonAndGranter() throws Exception {
        seed();

        assertThatThrownBy(() -> scorer(UUID.randomUUID(), match, person)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> scorer(club, UUID.randomUUID(), person)).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> scorer(club, match, UUID.randomUUID())).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("insert into scorer_assignment (club_id, match_id, person_id, granted_by_person_id) values ("
                + lit(club) + ", " + lit(match) + ", " + lit(person) + ", " + lit(UUID.randomUUID()) + ")"))
                .isInstanceOf(SQLException.class);
        exec("insert into scorer_assignment (club_id, match_id, person_id, granted_by_person_id) values ("
                + lit(club) + ", " + lit(match) + ", " + lit(person) + ", " + lit(otherPerson) + ")");
        assertThat(count("select count(*) from scorer_assignment where club_id = " + lit(club))).isEqualTo(1);
    }

    @Test
    void aTeamManagerAssignmentOnTheSameMatchIsUnaffectedAndDoesNotBlockAScorer() throws Exception {
        seed();
        exec("insert into team_manager_assignment (club_id, person_id, team_id, kind, match_id) values ("
                + lit(club) + ", " + lit(person) + ", " + lit(team) + ", 'MATCH', " + lit(match) + ")");

        scorer(club, match, person); // the same person may be both, each under its own table

        exec("delete from match where id = " + lit(match));
        assertThat(count("select count(*) from scorer_assignment where club_id = " + lit(club))).isZero();
        assertThat(count("select count(*) from team_manager_assignment where club_id = " + lit(club))).isZero();
    }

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

    private static UUID insert(String sql) throws SQLException {
        UUID id = UUID.randomUUID();
        exec(sql.replaceFirst("\\?", "'" + id + "'"));
        return id;
    }
}
