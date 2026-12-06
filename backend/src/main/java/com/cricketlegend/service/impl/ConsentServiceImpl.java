package com.cricketlegend.service.impl;

import com.cricketlegend.domain.ConsentAcceptance;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.dto.AcceptConsentRequest;
import com.cricketlegend.dto.ConsentAcceptanceDto;
import com.cricketlegend.dto.ConsentDocumentDto;
import com.cricketlegend.dto.ConsentStatusDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.ConsentAcceptanceRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.service.ConsentService;
import com.cricketlegend.service.support.ConsentDocuments;
import com.cricketlegend.service.support.ServerClock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/168-consent-and-waiver.md, phase 1 (record and show). The caller is resolved from the token; a SUSPENDED person is
 * refused with 403 as on activation. The acceptance table is append-only: this class only reads and inserts. Logs carry ids and
 * booleans, never the text.
 */
@Service
class ConsentServiceImpl implements ConsentService {

    private static final Logger log = LoggerFactory.getLogger(ConsentServiceImpl.class);

    private final PersonRepository personRepository;
    private final ConsentAcceptanceRepository acceptanceRepository;
    private final ConsentDocuments documents;
    private final boolean enabled;

    ConsentServiceImpl(
            PersonRepository personRepository,
            ConsentAcceptanceRepository acceptanceRepository,
            ConsentDocuments documents,
            @Value("${app.consent.enabled:false}") boolean enabled) {
        this.personRepository = personRepository;
        this.acceptanceRepository = acceptanceRepository;
        this.documents = documents;
        this.enabled = enabled;
    }

    @Override
    @Transactional(readOnly = true)
    public ConsentStatusDto status(Authentication authentication) {
        Person person = caller(authentication);
        if (person == null) {
            return new ConsentStatusDto(false, false, null);
        }
        if (!enabled) {
            return new ConsentStatusDto(false, true, null);
        }
        ConsentDocumentDto current = documents.current();
        boolean accepted = acceptanceRepository.existsByPersonIdAndDocumentKeyAndDocumentVersion(
                person.getId(), current.key(), current.version());
        return accepted ? new ConsentStatusDto(false, true, null) : new ConsentStatusDto(true, true, current);
    }

    /** Not transactional as a whole: a lost race on the unique key is read back after the failed insert's own transaction ends. */
    @Override
    public ConsentAcceptanceDto accept(Authentication authentication, AcceptConsentRequest request) {
        Person person = caller(authentication);
        if (person == null) {
            throw new NotFoundException("Person not found");
        }
        ConsentDocumentDto current = documents.current();
        if (!current.version().equals(request.version())) {
            throw new ValidationException("This is not the current version of the terms.");
        }
        if (!request.termsAccepted() || !request.nameVisibilityAccepted()) {
            throw new ValidationException("Both boxes must be ticked to continue.");
        }
        ConsentAcceptance existing = find(person, current);
        if (existing != null) {
            return toDto(existing);
        }
        try {
            ConsentAcceptance saved = acceptanceRepository.saveAndFlush(ConsentAcceptance.builder()
                    .personId(person.getId())
                    .documentKey(current.key())
                    .documentVersion(current.version())
                    .termsAccepted(true)
                    .nameVisibilityAccepted(true)
                    .acceptedAt(ServerClock.now())
                    .build());
            log.info("Consent accepted: personId={} document={} version={} terms={} nameVisibility={}",
                    person.getId(), current.key(), current.version(), true, true);
            return toDto(saved);
        } catch (DataIntegrityViolationException raced) {
            ConsentAcceptance first = find(person, current);
            if (first == null) {
                throw raced;
            }
            return toDto(first);
        }
    }

    private ConsentAcceptance find(Person person, ConsentDocumentDto current) {
        return acceptanceRepository
                .findByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), current.key(), current.version())
                .orElse(null);
    }

    private Person caller(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        Person person = personRepository.findByKeycloakUserId(authentication.getName()).orElse(null);
        if (person != null && person.getStatus() == PersonStatus.SUSPENDED) {
            log.warn("Suspended person refused on consent: personId={}", person.getId());
            throw new AccessDeniedException("This account is disabled.");
        }
        return person;
    }

    private static ConsentAcceptanceDto toDto(ConsentAcceptance a) {
        return new ConsentAcceptanceDto(
                a.getDocumentKey(), a.getDocumentVersion(), a.isTermsAccepted(), a.isNameVisibilityAccepted(), a.getAcceptedAt());
    }
}
