package com.cricketlegend.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.domain.LinkRequest;
import com.cricketlegend.domain.LinkRequesterRole;
import com.cricketlegend.domain.Person;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** docs/specs/164 rule 8: the role the requester chose (parent or the player themselves) reaches the manager's request card. */
class LinkRequestMapperTest {

    private final LinkRequestMapper mapper = new LinkRequestMapper();

    private LinkRequest request(LinkRequesterRole role) {
        return LinkRequest.builder().id(UUID.randomUUID()).typedFirstName("Sam").typedLastName("Kid")
                .typedDateOfBirth(LocalDate.of(2012, 6, 15)).requesterRole(role).build();
    }

    @Test
    void managerDtoCarriesTheRequesterRole() {
        Person pat = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("Parent").build();

        assertThat(mapper.toDto(request(LinkRequesterRole.PARENT), pat, null, null, LocalDate.of(2026, 12, 1)).requesterRole())
                .isEqualTo(LinkRequesterRole.PARENT);
        assertThat(mapper.toDto(request(LinkRequesterRole.PLAYER), pat, null, null, LocalDate.of(2026, 12, 1)).requesterRole())
                .isEqualTo(LinkRequesterRole.PLAYER);
    }

    @Test
    void anOldRequestWithNoRoleMapsToNone() {
        Person pat = Person.builder().id(UUID.randomUUID()).firstName("Pat").lastName("Parent").build();

        assertThat(mapper.toDto(request(null), pat, null, null, LocalDate.of(2026, 12, 1)).requesterRole()).isNull();
    }
}
