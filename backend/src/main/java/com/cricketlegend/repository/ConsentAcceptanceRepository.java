package com.cricketlegend.repository;

import com.cricketlegend.domain.ConsentAcceptance;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.repository.Repository;

/**
 * docs/specs/168-consent-and-waiver.md. Deliberately a bare {@link Repository}, not a {@code JpaRepository}: the record is
 * append-only, so only reads and an insert are exposed and no update or delete exists to be called.
 */
public interface ConsentAcceptanceRepository extends Repository<ConsentAcceptance, UUID> {

    Optional<ConsentAcceptance> findByPersonIdAndDocumentKeyAndDocumentVersion(
            UUID personId, String documentKey, String documentVersion);

    boolean existsByPersonIdAndDocumentKeyAndDocumentVersion(UUID personId, String documentKey, String documentVersion);

    ConsentAcceptance saveAndFlush(ConsentAcceptance acceptance);
}
