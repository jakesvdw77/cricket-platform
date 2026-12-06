package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.ConsentAcceptance;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.dto.AcceptConsentRequest;
import com.cricketlegend.dto.ConsentAcceptanceDto;
import com.cricketlegend.dto.ConsentStatusDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.ConsentAcceptanceRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.service.support.ConsentDocuments;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/** docs/specs/168 Test Plan: one test per rule of {@link ConsentServiceImpl}, against mocked collaborators. */
class ConsentServiceImplTest {

    private static final String KEY = ConsentDocuments.DOCUMENT_KEY;
    private static final String VERSION = ConsentDocuments.CURRENT_VERSION;

    private final PersonRepository personRepository = mock(PersonRepository.class);
    private final ConsentAcceptanceRepository acceptances = mock(ConsentAcceptanceRepository.class);
    private final ConsentDocuments documents = new ConsentDocuments(new ObjectMapper(), false);
    private final TestingAuthenticationToken caller = new TestingAuthenticationToken("kc-caller", null);
    private final Person person = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("One").status(PersonStatus.ACTIVE).build();

    private ConsentServiceImpl service(boolean enabled) {
        when(personRepository.findByKeycloakUserId("kc-caller")).thenReturn(Optional.of(person));
        return new ConsentServiceImpl(personRepository, acceptances, documents, enabled);
    }

    private ConsentAcceptance stored(Instant at) {
        return ConsentAcceptance.builder().id(UUID.randomUUID()).personId(person.getId()).documentKey(KEY)
                .documentVersion(VERSION).termsAccepted(true).nameVisibilityAccepted(true).acceptedAt(at).build();
    }

    private static AcceptConsentRequest ok() {
        return new AcceptConsentRequest(VERSION, true, true);
    }

    @Test
    void requiredWithTheDocumentWhenEnabledAndNotYetAccepted() {
        ConsentStatusDto status = service(true).status(caller);

        assertThat(status.required()).isTrue();
        assertThat(status.personKnown()).isTrue();
        assertThat(status.document()).isSameAs(documents.current());
    }

    @Test
    void notRequiredWhenSwitchedOffAndNothingIsLookedUp() {
        ConsentStatusDto status = service(false).status(caller);

        assertThat(status.required()).isFalse();
        assertThat(status.document()).isNull();
        verify(acceptances, never()).existsByPersonIdAndDocumentKeyAndDocumentVersion(any(), anyString(), anyString());
    }

    @Test
    void notRequiredWhenTheCallerHasNoPersonYet() {
        when(personRepository.findByKeycloakUserId("kc-caller")).thenReturn(Optional.empty());

        ConsentStatusDto status = new ConsentServiceImpl(personRepository, acceptances, documents, true).status(caller);

        assertThat(status.required()).isFalse();
        assertThat(status.personKnown()).isFalse();
        assertThat(status.document()).isNull();
    }

    @Test
    void notRequiredOnceTheCurrentVersionIsAccepted() {
        when(acceptances.existsByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, VERSION)).thenReturn(true);

        ConsentStatusDto status = service(true).status(caller);

        assertThat(status.required()).isFalse();
        assertThat(status.document()).isNull();
    }

    @Test
    void aNewVersionAsksAgainBecauseOnlyTheCurrentVersionIsLookedUp() {
        // an acceptance of "0" exists, but the lookup for the current version finds nothing
        when(acceptances.existsByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, "0")).thenReturn(true);
        when(acceptances.existsByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, VERSION)).thenReturn(false);

        assertThat(service(true).status(caller).required()).isTrue();
    }

    @Test
    void aSuspendedPersonIsRefusedOnBothCalls() {
        person.setStatus(PersonStatus.SUSPENDED);
        ConsentServiceImpl service = service(true);

        assertThatThrownBy(() -> service.status(caller)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.accept(caller, ok())).isInstanceOf(AccessDeniedException.class);
        verify(acceptances, never()).saveAndFlush(any());
    }

    @Test
    void acceptStoresBothTicksTheVersionAndTheServerTime() {
        when(acceptances.findByPersonIdAndDocumentKeyAndDocumentVersion(any(), anyString(), anyString())).thenReturn(Optional.empty());
        when(acceptances.saveAndFlush(any())).thenAnswer(i -> i.getArgument(0));

        Instant before = Instant.now().minusSeconds(1);
        ConsentAcceptanceDto dto = service(true).accept(caller, ok());

        assertThat(dto.documentKey()).isEqualTo(KEY);
        assertThat(dto.version()).isEqualTo(VERSION);
        assertThat(dto.termsAccepted()).isTrue();
        assertThat(dto.nameVisibilityAccepted()).isTrue();
        assertThat(dto.acceptedAt()).isAfter(before);
        verify(acceptances).saveAndFlush(any());
    }

    @Test
    void aRepeatReturnsTheFirstRecordWithoutWritingAgain() {
        ConsentAcceptance first = stored(Instant.parse("2026-12-01T10:00:00Z"));
        when(acceptances.findByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, VERSION)).thenReturn(Optional.of(first));

        ConsentAcceptanceDto dto = service(true).accept(caller, ok());

        assertThat(dto.acceptedAt()).isEqualTo(Instant.parse("2026-12-01T10:00:00Z"));
        verify(acceptances, never()).saveAndFlush(any());
    }

    @Test
    void aLostRaceOnTheUniqueKeyReturnsTheFirstRecord() {
        ConsentAcceptance first = stored(Instant.parse("2026-12-01T10:00:00Z"));
        when(acceptances.findByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, VERSION))
                .thenReturn(Optional.empty(), Optional.of(first));
        when(acceptances.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate key"));

        ConsentAcceptanceDto dto = service(true).accept(caller, ok());

        assertThat(dto.acceptedAt()).isEqualTo(first.getAcceptedAt());
        verify(acceptances, times(2)).findByPersonIdAndDocumentKeyAndDocumentVersion(person.getId(), KEY, VERSION);
    }

    @Test
    void anIntegrityErrorWithNoRecordBehindItIsNotSwallowed() {
        when(acceptances.findByPersonIdAndDocumentKeyAndDocumentVersion(any(), anyString(), anyString())).thenReturn(Optional.empty());
        when(acceptances.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("other"));
        ConsentServiceImpl service = service(true);

        assertThatThrownBy(() -> service.accept(caller, ok())).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void aVersionThatIsNotTheCurrentOneIs400AndWritesNothing() {
        ConsentServiceImpl service = service(true);

        assertThatThrownBy(() -> service.accept(caller, new AcceptConsentRequest("0", true, true))).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.accept(caller, new AcceptConsentRequest(null, true, true))).isInstanceOf(ValidationException.class);
        verify(acceptances, never()).saveAndFlush(any());
    }

    @Test
    void eitherTickFalseIs400AndWritesNothing() {
        ConsentServiceImpl service = service(true);

        assertThatThrownBy(() -> service.accept(caller, new AcceptConsentRequest(VERSION, false, true))).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.accept(caller, new AcceptConsentRequest(VERSION, true, false))).isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.accept(caller, new AcceptConsentRequest(VERSION, false, false))).isInstanceOf(ValidationException.class);
        verify(acceptances, never()).saveAndFlush(any());
    }

    @Test
    void acceptWithNoPersonIsNotFound() {
        when(personRepository.findByKeycloakUserId("kc-caller")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> new ConsentServiceImpl(personRepository, acceptances, documents, true).accept(caller, ok()))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void theDocumentIsReadFromTheTextFiles() {
        var doc = documents.current();

        assertThat(doc.key()).isEqualTo("PLATFORM_TERMS");
        assertThat(doc.version()).isEqualTo("1");
        assertThat(doc.title()).isNotBlank();
        assertThat(doc.bodyMarkdown()).isNotBlank();
        assertThat(doc.checkboxes()).extracting("id").containsExactly("terms", "nameVisibility");
        assertThat(doc.checkboxes()).allSatisfy(c -> assertThat(c.label()).isNotBlank());
    }
}
