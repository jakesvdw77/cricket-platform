package com.cricketlegend.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.domain.Club;
import com.cricketlegend.dto.ClubOptionDto;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

/** docs/specs/169 rule 9: the club picker of the link request form carries the club's slug so the form can preselect the club of the address. */
class ClubMapperTest {

    private final ClubMapper mapper = Mappers.getMapper(ClubMapper.class);

    @Test
    void toOptionDtoCarriesIdNameAndSlug() {
        Club club = Club.builder().id(UUID.randomUUID()).name("Irene Cricket Club").slug("irene").build();

        ClubOptionDto dto = mapper.toOptionDto(club);

        assertThat(dto.id()).isEqualTo(club.getId());
        assertThat(dto.name()).isEqualTo("Irene Cricket Club");
        assertThat(dto.slug()).isEqualTo("irene");
    }
}
