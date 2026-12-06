package com.cricketlegend.service.support;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Serialises the first sign-in work of one login. A brand-new account's very first page load fires several requests at once
 * ({@code POST /me/activate}, {@code POST /me/register} more than once); without a lock each one finds no {@code Person} and tries
 * to create it, and all but one fail on {@code person_keycloak_user_id_key} (a 500 shown to the person as "Something went wrong").
 * The lock is a Postgres transaction-level advisory lock keyed on the login's id: the second request waits until the first
 * commits, then finds the person the first one made. It is released at commit or rollback, so nothing can stay locked.
 */
@Component
public class SignInLock {

    @PersistenceContext
    private EntityManager entityManager;

    /** Takes the lock for this login inside the caller's transaction (it must already be in one). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void acquire(String keycloakUserId) {
        entityManager
                .createNativeQuery("select 1 from (select pg_advisory_xact_lock(hashtext(:id))) as locked")
                .setParameter("id", keycloakUserId)
                .getSingleResult();
    }
}
