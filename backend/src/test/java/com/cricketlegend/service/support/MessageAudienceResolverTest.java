package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerSection;
import com.cricketlegend.domain.Season;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.exception.MessageAudienceEmptyException;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.PlayerSectionRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** docs/specs/161-communication.md rules 1 and 2: how each audience becomes a list of active players. */
class MessageAudienceResolverTest {

    private final UUID clubId = UUID.randomUUID();
    private final UUID sectionId = UUID.randomUUID();
    private final UUID childSectionId = UUID.randomUUID();
    private final UUID teamId = UUID.randomUUID();

    private PlayerProfileRepository profiles;
    private PlayerSectionRepository playerSections;
    private TeamSquadMemberRepository squads;
    private SeasonRepository seasons;
    private AccessService access;
    private MessageAudienceResolver resolver;

    @BeforeEach
    void setUp() {
        profiles = mock(PlayerProfileRepository.class);
        playerSections = mock(PlayerSectionRepository.class);
        squads = mock(TeamSquadMemberRepository.class);
        seasons = mock(SeasonRepository.class);
        access = mock(AccessService.class);
        resolver = new MessageAudienceResolver(profiles, playerSections, squads, seasons, access);
    }

    private PlayerProfile profile(boolean active) {
        return profile(clubId, active);
    }

    private PlayerProfile profile(UUID club, boolean active) {
        return PlayerProfile.builder().id(UUID.randomUUID()).clubId(club).personId(UUID.randomUUID()).active(active).build();
    }

    private static Season season(LocalDate start, LocalDate end, Instant createdAt) {
        return Season.builder().id(UUID.randomUUID()).label("s").startDate(start).endDate(end).active(true).createdAt(createdAt).build();
    }

    private static TeamSquadMember member(UUID team, UUID season, PlayerProfile p) {
        return TeamSquadMember.builder().teamId(team).seasonId(season).playerProfileId(p.getId()).build();
    }

    // ---- CLUB ----

    @Test
    void clubReachesEveryActivePlayerOfTheClubOnlyAndSortedById() {
        PlayerProfile a = profile(true);
        PlayerProfile b = profile(true);
        when(profiles.findByClubId(clubId)).thenReturn(List.of(a, profile(false), b, profile(UUID.randomUUID(), true)));

        List<UUID> result = resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null);

        assertThat(result).containsExactlyInAnyOrder(a.getId(), b.getId()).isSorted();
    }

    @Test
    void clubWithOnlyInactivePlayersIsEmpty() {
        when(profiles.findByClubId(clubId)).thenReturn(List.of(profile(false)));
        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.CLUB, null, null, null))
                .isInstanceOf(MessageAudienceEmptyException.class)
                .hasMessage("There is nobody to send this to");
    }

    // ---- SECTION ----

    @Test
    void sectionIncludesPlayersInDescendantSectionsOnceEachAndSkipsInactive() {
        PlayerProfile inParent = profile(true);
        PlayerProfile inChild = profile(true);
        PlayerProfile inBoth = profile(true);
        PlayerProfile inactive = profile(false);
        when(access.sectionAndDescendantIds(clubId, sectionId)).thenReturn(Set.of(sectionId, childSectionId));
        when(playerSections.findBySectionIdIn(Set.of(sectionId, childSectionId))).thenReturn(List.of(
                PlayerSection.builder().playerProfileId(inParent.getId()).sectionId(sectionId).build(),
                PlayerSection.builder().playerProfileId(inChild.getId()).sectionId(childSectionId).build(),
                PlayerSection.builder().playerProfileId(inBoth.getId()).sectionId(sectionId).build(),
                PlayerSection.builder().playerProfileId(inBoth.getId()).sectionId(childSectionId).build(),
                PlayerSection.builder().playerProfileId(inactive.getId()).sectionId(sectionId).build()));
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(inParent, inChild, inBoth, inactive));

        List<UUID> result = resolver.resolve(clubId, MessageAudienceType.SECTION, sectionId, null, null);

        assertThat(result).containsExactlyInAnyOrder(inParent.getId(), inChild.getId(), inBoth.getId());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<UUID>> asked = ArgumentCaptor.forClass(Iterable.class);
        verify(profiles).findAllById(asked.capture());
        Set<UUID> candidateIds = new HashSet<>();
        asked.getValue().forEach(candidateIds::add);
        assertThat(candidateIds).hasSize(4); // the duplicate tag collapsed into one candidate
    }

    @Test
    void sectionWithNoTaggedPlayersIsRefusedWithoutLoadingProfiles() {
        when(access.sectionAndDescendantIds(clubId, sectionId)).thenReturn(Set.of(sectionId));
        when(playerSections.findBySectionIdIn(Set.of(sectionId))).thenReturn(List.of());

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.SECTION, sectionId, null, null))
                .isInstanceOf(MessageAudienceEmptyException.class);
        verify(profiles, never()).findAllById(anyCollection());
    }

    @Test
    void sectionPlayersOfAnotherClubAreDropped() {
        PlayerProfile foreign = profile(UUID.randomUUID(), true);
        when(access.sectionAndDescendantIds(clubId, sectionId)).thenReturn(Set.of(sectionId));
        when(playerSections.findBySectionIdIn(Set.of(sectionId)))
                .thenReturn(List.of(PlayerSection.builder().playerProfileId(foreign.getId()).sectionId(sectionId).build()));
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(foreign));

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.SECTION, sectionId, null, null))
                .isInstanceOf(MessageAudienceEmptyException.class);
    }

    // ---- TEAM ----

    @Test
    void teamUsesTheSquadOfTheSeasonContainingToday() {
        LocalDate today = LocalDate.now();
        Season current = season(today.minusDays(10), today.plusDays(10), Instant.parse("2020-01-01T00:00:00Z"));
        Season newerButFuture = season(today.plusDays(100), today.plusDays(200), Instant.parse("2030-01-01T00:00:00Z"));
        PlayerProfile inSquad = profile(true);
        when(seasons.findByClubId(clubId)).thenReturn(List.of(newerButFuture, current));
        when(squads.findByTeamIdAndSeasonId(teamId, current.getId())).thenReturn(List.of(member(teamId, current.getId(), inSquad)));
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(inSquad));

        assertThat(resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null)).containsExactly(inSquad.getId());
        verify(squads, never()).findByTeamIdAndSeasonId(teamId, newerButFuture.getId());
    }

    @Test
    void teamFallsBackToTheMostRecentlyCreatedSeasonWhenNoSeasonContainsToday() {
        LocalDate today = LocalDate.now();
        Season older = season(today.minusYears(3), today.minusYears(2), Instant.parse("2020-01-01T00:00:00Z"));
        Season latest = season(today.minusYears(2), today.minusYears(1), Instant.parse("2021-01-01T00:00:00Z"));
        PlayerProfile p = profile(true);
        when(seasons.findByClubId(clubId)).thenReturn(List.of(latest, older));
        when(squads.findByTeamIdAndSeasonId(teamId, latest.getId())).thenReturn(List.of(member(teamId, latest.getId(), p)));
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(p));

        assertThat(resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null)).containsExactly(p.getId());
    }

    @Test
    void teamOfAClubWithNoSeasonsIsRefusedAndNoSquadIsQueried() {
        when(seasons.findByClubId(clubId)).thenReturn(List.of());

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null))
                .isInstanceOf(MessageAudienceEmptyException.class);
        verifyNoInteractions(squads);
    }

    @Test
    void teamWithAnEmptySquadOrOnlyInactiveMembersIsRefused() {
        LocalDate today = LocalDate.now();
        Season current = season(today.minusDays(1), today.plusDays(1), Instant.now());
        PlayerProfile inactive = profile(false);
        when(seasons.findByClubId(clubId)).thenReturn(List.of(current));
        when(squads.findByTeamIdAndSeasonId(teamId, current.getId())).thenReturn(List.of(member(teamId, current.getId(), inactive)));
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(inactive));

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.TEAM, null, teamId, null))
                .isInstanceOf(MessageAudienceEmptyException.class);
    }

    // ---- PLAYER ----

    @Test
    void anActivePlayerIsTheWholeAudience() {
        PlayerProfile p = profile(true);
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(p));

        assertThat(resolver.resolve(clubId, MessageAudienceType.PLAYER, null, null, p.getId())).containsExactly(p.getId());
    }

    @Test
    void anInactivePlayerIsRefused() {
        PlayerProfile p = profile(false);
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(p));

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.PLAYER, null, null, p.getId()))
                .isInstanceOf(MessageAudienceEmptyException.class);
    }

    @Test
    void aPlayerOfAnotherClubIsRefused() {
        PlayerProfile p = profile(UUID.randomUUID(), true);
        when(profiles.findAllById(anyCollection())).thenReturn(List.of(p));

        assertThatThrownBy(() -> resolver.resolve(clubId, MessageAudienceType.PLAYER, null, null, p.getId()))
                .isInstanceOf(MessageAudienceEmptyException.class);
    }
}
