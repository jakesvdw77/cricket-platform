package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerVerificationStatus;
import com.cricketlegend.dto.FollowingClubDto;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** docs/specs/171: the one "player's clubs" rule: active and not REJECTED, by club name, each club once. */
class FollowedClubsTest {

    private final UUID personId = UUID.randomUUID();
    private final Club zebra = Club.builder().id(UUID.randomUUID()).name("Zebra CC").build();
    private final Club apple = Club.builder().id(UUID.randomUUID()).name("apple CC").build();
    private final Club rejectedClub = Club.builder().id(UUID.randomUUID()).name("Rejected CC").build();
    private final Club inactiveClub = Club.builder().id(UUID.randomUUID()).name("Inactive CC").build();
    private PlayerProfileRepository profiles;
    private FollowedClubs clubs;

    private PlayerProfile profile(Club club, boolean active, PlayerVerificationStatus status) {
        return PlayerProfile.builder().id(UUID.randomUUID()).personId(personId).clubId(club.getId()).active(active)
                .verificationStatus(status).build();
    }

    @BeforeEach
    void setUp() {
        profiles = mock(PlayerProfileRepository.class);
        ClubRepository clubRepository = mock(ClubRepository.class);
        when(clubRepository.findAllById(any())).thenReturn(List.of(zebra, apple, rejectedClub, inactiveClub));
        clubs = new FollowedClubs(profiles, clubRepository);
        when(profiles.findByPersonIdIn(any())).thenReturn(List.of(
                profile(zebra, true, PlayerVerificationStatus.VERIFIED),
                profile(apple, true, PlayerVerificationStatus.VERIFIED),
                profile(apple, true, PlayerVerificationStatus.VERIFIED),
                profile(rejectedClub, true, PlayerVerificationStatus.REJECTED),
                profile(inactiveClub, false, PlayerVerificationStatus.VERIFIED)));
    }

    @Test
    void activeNotRejectedClubsAreListedOnceEachByNameAndRejectedOrInactiveOnesAreLeftOut() {
        Map<UUID, List<FollowingClubDto>> result = clubs.forPlayers(Set.of(personId));

        assertThat(result.get(personId)).extracting(FollowingClubDto::name).containsExactly("apple CC", "Zebra CC");
        assertThat(result.get(personId)).extracting(FollowingClubDto::clubId).containsExactly(apple.getId(), zebra.getId());
    }

    @Test
    void orderedProfilesFollowTheSameFilterAndOrder() {
        List<PlayerProfile> all = profiles.findByPersonIdIn(Set.of(personId));

        assertThat(clubs.orderedProfiles(all)).extracting(PlayerProfile::getClubId)
                .containsExactly(apple.getId(), apple.getId(), zebra.getId());
    }

    @Test
    void aPlayerWithNoCountingClubIsAbsentAndNoIdsMeansNoQuery() {
        when(profiles.findByPersonIdIn(any())).thenReturn(List.of(profile(rejectedClub, true, PlayerVerificationStatus.REJECTED)));

        assertThat(clubs.forPlayers(Set.of(personId))).doesNotContainKey(personId);
        assertThat(clubs.forPlayers(Set.of())).isEmpty();
    }
}
