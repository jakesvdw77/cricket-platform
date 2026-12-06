package com.cricketlegend.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cricketlegend.repository.ConsentAcceptanceRepository;
import java.lang.reflect.Method;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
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
import org.springframework.data.repository.Repository;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/**
 * docs/specs/168 Test Plan, migration tier: {@code 078-consent-acceptance.sql} applies on the whole changelog, the unique
 * (person, document key, version) constraint refuses a repeat but allows a new version or another person, the person foreign key
 * holds, the defaults apply, and the record is append-only at the code level (the repository exposes no update or delete).
 */
@Testcontainers
class ConsentMigrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    private static Connection connection;

    @BeforeAll
    static void migrate() throws Exception {
        connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        connection.setAutoCommit(true);
        Database database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
        new Liquibase("db/changelog/db.changelog-master.xml", new ClassLoaderResourceAccessor(), database)
                .update(new Contexts(), new LabelExpression());
        connection.setAutoCommit(true);
    }

    private UUID person() throws SQLException {
        UUID id = UUID.randomUUID();
        exec("insert into person (id, first_name, last_name, email) values ('%s', 'Pat', 'One', '%s@example.com')".formatted(id, UUID.randomUUID()));
        return id;
    }

    private static void accept(UUID person, String key, String version) throws SQLException {
        exec("insert into consent_acceptance (person_id, document_key, document_version, terms_accepted, name_visibility_accepted) "
                + "values ('%s', '%s', '%s', true, true)".formatted(person, key, version));
    }

    @Test
    void anAcceptanceTakesItsIdAndTimeByDefault() throws Exception {
        UUID p = person();
        accept(p, "PLATFORM_TERMS", "1");

        assertThat(count("select count(*) from consent_acceptance where person_id = '" + p
                + "' and id is not null and accepted_at is not null")).isEqualTo(1);
    }

    @Test
    void theUniquePersonKeyAndVersionRefusesARepeatButAllowsANewVersionOrAnotherPerson() throws Exception {
        UUID p = person();
        UUID other = person();
        accept(p, "PLATFORM_TERMS", "1");

        assertThatThrownBy(() -> accept(p, "PLATFORM_TERMS", "1")).isInstanceOf(SQLException.class);
        accept(p, "PLATFORM_TERMS", "2"); // a new version asks again
        accept(p, "OTHER_DOCUMENT", "1");
        accept(other, "PLATFORM_TERMS", "1");

        assertThat(count("select count(*) from consent_acceptance where person_id = '" + p + "'")).isEqualTo(3);
    }

    @Test
    void anAcceptanceNeedsARealPerson() {
        assertThatThrownBy(() -> accept(UUID.randomUUID(), "PLATFORM_TERMS", "1")).isInstanceOf(SQLException.class);
    }

    @Test
    void bothTicksAndTheKeyAndVersionAreRequired() throws Exception {
        UUID p = person();

        assertThatThrownBy(() -> exec("insert into consent_acceptance (person_id, document_key, document_version, terms_accepted) "
                + "values ('" + p + "', 'PLATFORM_TERMS', '1', true)")).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("insert into consent_acceptance (person_id, document_key, terms_accepted, name_visibility_accepted) "
                + "values ('" + p + "', 'PLATFORM_TERMS', true, true)")).isInstanceOf(SQLException.class);
    }

    @Test
    void aRowWithAFalseTickIsRefusedByTheCheck() throws Exception {
        UUID p = person();

        assertThatThrownBy(() -> exec("insert into consent_acceptance (person_id, document_key, document_version, terms_accepted, name_visibility_accepted) "
                + "values ('" + p + "', 'PLATFORM_TERMS', '1', true, false)")).isInstanceOf(SQLException.class);
        assertThatThrownBy(() -> exec("insert into consent_acceptance (person_id, document_key, document_version, terms_accepted, name_visibility_accepted) "
                + "values ('" + p + "', 'PLATFORM_TERMS', '1', false, true)")).isInstanceOf(SQLException.class);
        assertThat(count("select count(*) from consent_acceptance where person_id = '" + p + "'")).isZero();
    }

    @Test
    void theRepositoryIsAppendOnlyWithNoUpdateOrDeleteMethod() {
        assertThat(Repository.class).isAssignableFrom(ConsentAcceptanceRepository.class);
        assertThat(org.springframework.data.jpa.repository.JpaRepository.class.isAssignableFrom(ConsentAcceptanceRepository.class)).isFalse();
        assertThat(Arrays.stream(ConsentAcceptanceRepository.class.getMethods()).map(Method::getName))
                .noneMatch(n -> n.startsWith("delete") || n.startsWith("remove") || n.startsWith("update"))
                .containsExactlyInAnyOrder("findByPersonIdAndDocumentKeyAndDocumentVersion",
                        "existsByPersonIdAndDocumentKeyAndDocumentVersion", "saveAndFlush");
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
}
