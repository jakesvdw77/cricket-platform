package com.cricketlegend.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;
import liquibase.changelog.ChangeSet;
import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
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
 * docs/specs/170 Acceptance 4: {@code 079-person-welcome-sent-at.sql} marks everyone who already has a login as welcomed and
 * leaves everyone without one null. Applies the changelog up to 078 on a raw Postgres, seeds two people, then applies the rest.
 */
@Testcontainers
class PersonWelcomeSentAtMigrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    @Test
    void existingLoginsAreMarkedWelcomedAndPeopleWithoutOneStayNull() throws Exception {
        try (Connection c = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())) {
            c.setAutoCommit(true);
            Database database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(c));
            Liquibase liquibase = new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database);

            // everything before 079 first, so the two people exist when the migration runs
            List<ChangeSet> all = liquibase.getDatabaseChangeLog().getChangeSets();
            int before = 0;
            while (!all.get(before).getFilePath().contains("079-person-welcome-sent-at")) {
                before++;
            }
            liquibase.update(before, new Contexts(), new LabelExpression());
            assertThat(count(c, "select count(*) from information_schema.columns where table_name = 'person' and column_name = 'welcome_sent_at'")).isZero();
            UUID withLogin = UUID.randomUUID();
            UUID withoutLogin = UUID.randomUUID();
            seedBefore(c, withLogin, withoutLogin);

            liquibase.update(new Contexts(), new LabelExpression());

            assertThat(count(c, "select count(*) from person where id = '" + withLogin + "' and welcome_sent_at is not null")).isEqualTo(1);
            assertThat(count(c, "select count(*) from person where id = '" + withoutLogin + "' and welcome_sent_at is null")).isEqualTo(1);
        }
    }

    private static void seedBefore(Connection c, UUID withLogin, UUID withoutLogin) throws SQLException {
        try (Statement s = c.createStatement()) {
            s.executeUpdate("insert into person (id, first_name, last_name, email, keycloak_user_id) values ('" + withLogin
                    + "', 'Has', 'Login', '" + UUID.randomUUID() + "@example.com', 'kc-" + UUID.randomUUID() + "')");
            s.executeUpdate("insert into person (id, first_name, last_name, email) values ('" + withoutLogin
                    + "', 'No', 'Login', '" + UUID.randomUUID() + "@example.com')");
        }
    }

    private static int count(Connection c, String sql) throws SQLException {
        try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) {
            r.next();
            return r.getInt(1);
        }
    }
}
