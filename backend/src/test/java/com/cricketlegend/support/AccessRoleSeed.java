package com.cricketlegend.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Migration 064 seeds the five built-in access roles (docs/specs/150), and a later migration that adds a permission to
 * them (073, docs/specs/161) seeds that too. A test that runs {@code TRUNCATE ... CASCADE} on {@code club} wipes them,
 * because {@code access_role.club_id} references {@code club}, and every later test in the same database would then find
 * no roles and refuse every manager. Call {@link #restore} after such a truncate. It replays every migration listed in
 * {@link #SEEDING_MIGRATIONS}: add a migration there whenever it inserts into {@code access_role} or {@code
 * access_role_permission}.
 */
public final class AccessRoleSeed {

    /** The migrations whose INSERTs into access_role and access_role_permission make up the built-in roles. */
    static final String[] SEEDING_MIGRATIONS = {"db/changelog/v1/064-access-roles.sql", "db/changelog/v1/073-communication.sql"};

    private AccessRoleSeed() {}

    public static void restore(JdbcTemplate jdbc) {
        try {
            for (String migration : SEEDING_MIGRATIONS) {
                String sql = new ClassPathResource(migration).getContentAsString(StandardCharsets.UTF_8);
                for (String statement : sql.split(";\\s*\\n")) {
                    String trimmed = statement.trim();
                    int insert = trimmed.indexOf("INSERT INTO access_role");
                    if (insert >= 0) {
                        jdbc.execute(trimmed.substring(insert) + " ON CONFLICT DO NOTHING");
                    }
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
