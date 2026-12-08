package com.cricketlegend.service.support;

import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerVerificationStatus;
import com.cricketlegend.dto.FollowingClubDto;
import com.cricketlegend.repository.ClubRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * The one definition of "the player's clubs" for followers and follow invitations (docs/specs/171): a club counts when the
 * player's record there is active and not REJECTED. Clubs are ordered by name (case-insensitive, then id) and listed once each.
 */
@Component
public class FollowedClubs {

    private final PlayerProfileRepository playerProfileRepository;
    private final ClubRepository clubRepository;

    public FollowedClubs(PlayerProfileRepository playerProfileRepository, ClubRepository clubRepository) {
        this.playerProfileRepository = playerProfileRepository;
        this.clubRepository = clubRepository;
    }

    /** True when this club record is one of the player's current clubs (active, not rejected). */
    public static boolean counts(PlayerProfile profile) {
        return profile.isActive() && profile.getVerificationStatus() != PlayerVerificationStatus.REJECTED;
    }

    /** The clubs of each of these players (a player with none is absent from the map). */
    public Map<UUID, List<FollowingClubDto>> forPlayers(Collection<UUID> personIds) {
        if (personIds.isEmpty()) {
            return Map.of();
        }
        return byPlayer(playerProfileRepository.findByPersonIdIn(Set.copyOf(personIds)));
    }

    /** The clubs of the players owning these records, in one club query; records that do not count are ignored. */
    public Map<UUID, List<FollowingClubDto>> byPlayer(Collection<PlayerProfile> profiles) {
        Map<UUID, Club> clubs = clubsOf(profiles);
        Map<UUID, List<FollowingClubDto>> result = new HashMap<>();
        Map<UUID, List<PlayerProfile>> grouped = profiles.stream()
                .filter(p -> counts(p) && clubs.containsKey(p.getClubId()))
                .collect(Collectors.groupingBy(PlayerProfile::getPersonId));
        grouped.forEach((personId, own) -> {
            Map<UUID, FollowingClubDto> distinct = new LinkedHashMap<>();
            sorted(own, clubs).forEach(p -> distinct.putIfAbsent(
                    p.getClubId(), new FollowingClubDto(p.getClubId(), clubs.get(p.getClubId()).getName())));
            result.put(personId, new ArrayList<>(distinct.values()));
        });
        return result;
    }

    /** These club records (those that count) ordered by club name, for choosing the default club. */
    public List<PlayerProfile> orderedProfiles(Collection<PlayerProfile> profiles) {
        Map<UUID, Club> clubs = clubsOf(profiles);
        return sorted(profiles.stream().filter(p -> counts(p) && clubs.containsKey(p.getClubId())).toList(), clubs);
    }

    private Map<UUID, Club> clubsOf(Collection<PlayerProfile> profiles) {
        Set<UUID> ids = profiles.stream().map(PlayerProfile::getClubId).collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        return clubRepository.findAllById(ids).stream().collect(Collectors.toMap(Club::getId, c -> c));
    }

    private static List<PlayerProfile> sorted(Collection<PlayerProfile> profiles, Map<UUID, Club> clubs) {
        return profiles.stream()
                .sorted(Comparator.comparing((PlayerProfile p) -> clubs.get(p.getClubId()).getName(), String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(PlayerProfile::getClubId))
                .toList();
    }
}
