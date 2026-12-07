package com.cricketlegend.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;
import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.changelog.ChangeSet;
import liquibase.database.Database;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * docs/specs/171 Test Plan, migration tier: {@code 080-person-link-levels.sql} over links that already exist. Every earlier link
 * (active main, active other, a waiting invitation) becomes level CONTACT with all five switches on, so nothing changes for anyone;
 * and the new constraints hold: a follower has no club and only the stats and results switch, a non-follower needs a club, a share
 * link invitation needs no email or account, a token hash is unique and a follower is open only once per account and player.
 */
@Testcontainers
class PersonLinkLevelsMigrationOverEarlierDataTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    @Test
    void existingLinksBecomeContactsWithEverySwitchOnAndTheNewConstraintsHold() throws Exception {
        try (Connection c = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
            c.setAutoCommit(true);
            Database database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(c));
            Liquibase liquibase = new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database);

            List<ChangeSet> all = liquibase.getDatabaseChangeLog().getChangeSets();
            int before = 0;
            while (!all.get(before).getFilePath().contains("080-person-link-levels")) {
                before++;
            }
            liquibase.update(before, new Contexts(), new LabelExpression());
            c.setAutoCommit(true);
            assertThat(count(c, "select count(*) from information_schema.columns where table_name = 'person_link' and column_name = 'level'"))
                    .isZero();

            UUID club = uuid();
            UUID parent = uuid();
            UUID helper = uuid();
            UUID kid = uuid();
            UUID mainLink = uuid();
            UUID otherLink = uuid();
            UUID inviteLink = uuid();
            exec(c, "insert into club (id, name, slug, status) values ('" + club + "', 'Riverside', '" + uuid() + "', 'ACTIVE')");
            person(c, parent, "Pat");
            person(c, helper, "Hel");
            person(c, kid, "Sam");
            link(c, mainLink, parent, kid, club, "ACTIVE", true);
            link(c, otherLink, helper, kid, club, "ACTIVE", false);
            exec(c, "insert into person_link (id, invited_email, subject_person_id, club_id, status, granted_via) values ('" + inviteLink
                    + "', 'x@example.com', '" + kid + "', '" + club + "', 'INVITED', 'AGENT_INVITE')");

            liquibase.update(new Contexts(), new LabelExpression());
            c.setAutoCommit(true);

            for (UUID id : List.of(mainLink, otherLink, inviteLink)) {
                assertThat(count(c, "select count(*) from person_link where id = '" + id + "' and level = 'CONTACT' and can_stats_results "
                        + "and can_schedule and can_availability and can_updates and can_edit_profile and invite_token_hash is null"))
                        .as("link " + id).isEqualTo(1);
            }
            assertThat(count(c, "select count(*) from person_link where is_main and id = '" + mainLink + "'")).isEqualTo(1);

            // a follower: no club, stats and results only, never main
            UUID fan = uuid();
            person(c, fan, "Fan");
            UUID fan2 = uuid();
            person(c, fan2, "Fan2");
            exec(c, follower(fan, kid, "true, false, false, false, false", false));
            assertThatThrownBy(() -> exec(c, follower(fan, kid, "true, false, false, false, false", false)))
                    .as("one open follow per account and player").isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> exec(c, follower(fan2, kid, "true, true, false, false, false", false)))
                    .as("a follower holds no other switch").isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> exec(c, follower(fan2, kid, "true, false, false, false, false", true)))
                    .as("a follower is never main").isInstanceOf(SQLException.class);
            // a contact still needs a club
            assertThatThrownBy(() -> exec(c, "insert into person_link (account_person_id, subject_person_id, status, granted_via, level) values ('"
                    + fan2 + "', '" + kid + "', 'ACTIVE', 'EMAIL_MATCH', 'CONTACT')")).isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> exec(c, "insert into person_link (account_person_id, subject_person_id, club_id, status, granted_via, level) values ('"
                    + fan2 + "', '" + kid + "', '" + club + "', 'ACTIVE', 'EMAIL_MATCH', 'BOGUS')")).isInstanceOf(SQLException.class);

            // a share link invitation: no account, no email, only a token hash, and that hash is unique
            String hash = "a".repeat(64);
            exec(c, "insert into person_link (subject_person_id, status, granted_via, level, invite_token_hash, can_stats_results, can_schedule, "
                    + "can_availability, can_updates, can_edit_profile) values ('" + kid + "', 'INVITED', 'AGENT_INVITE', 'FOLLOWER', '" + hash
                    + "', true, false, false, false, false)");
            assertThatThrownBy(() -> exec(c, "insert into person_link (subject_person_id, status, granted_via, level, invite_token_hash, can_stats_results, "
                    + "can_schedule, can_availability, can_updates, can_edit_profile) values ('" + kid + "', 'INVITED', 'AGENT_INVITE', 'FOLLOWER', '"
                    + hash + "', true, false, false, false, false)")).as("token hash unique").isInstanceOf(SQLException.class);
            // a link with no account, no email and no token is still refused
            assertThatThrownBy(() -> exec(c, "insert into person_link (subject_person_id, club_id, status, granted_via) values ('" + kid + "', '"
                    + club + "', 'INVITED', 'AGENT_INVITE')")).isInstanceOf(SQLException.class);
        }
    }

    private static String follower(UUID account, UUID subject, String switches, boolean main) {
        return "insert into person_link (account_person_id, subject_person_id, status, granted_via, level, is_main, can_stats_results, can_schedule, "
                + "can_availability, can_updates, can_edit_profile) values ('" + account + "', '" + subject + "', 'ACTIVE', 'AGENT_INVITE', 'FOLLOWER', "
                + main + ", " + switches + ")";
    }

    private static UUID uuid() {
        return UUID.randomUUID();
    }

    private static void person(Connection c, UUID id, String first) throws SQLException {
        exec(c, "insert into person (id, first_name, last_name, email) values ('" + id + "', '" + first + "', 'Test', '" + id + "@example.com')");
    }

    private static void link(Connection c, UUID id, UUID account, UUID subject, UUID club, String status, boolean main) throws SQLException {
        exec(c, "insert into person_link (id, account_person_id, subject_person_id, club_id, status, is_main, granted_via) values ('" + id + "', '"
                + account + "', '" + subject + "', '" + club + "', '" + status + "', " + main + ", 'EMAIL_MATCH')");
    }

    private static void exec(Connection c, String sql) throws SQLException {
        try (Statement s = c.createStatement()) {
            s.executeUpdate(sql);
        }
    }

    private static int count(Connection c, String sql) throws SQLException {
        try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) {
            r.next();
            return r.getInt(1);
        }
    }
}
