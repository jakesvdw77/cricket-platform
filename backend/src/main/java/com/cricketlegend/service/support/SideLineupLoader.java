package com.cricketlegend.service.support;

import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.MatchSquadMember;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayingRole;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.repository.MatchSidePlayerRepository;
import com.cricketlegend.repository.MatchSquadMemberRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * docs/specs/164 rule 7 and docs/specs/165 rule 14, shared by the team manager and the scorer views: one side's line-up in
 * batting order (positionless after the positioned, then the twelfth man), with the shirt number precedence (match squad
 * number, then season squad number, then the player's standing number) and the captain and keeper markers. It returns the
 * profile and person rows and <b>never builds contacts</b>: each caller maps a {@link LoadedPlayer} to its own DTO, so a view
 * that must carry no contact data cannot leak one by a mapping mistake. Reads only; it applies no access rule (the caller did).
 */
@Component
public class SideLineupLoader {

    /** One player of a side, as rows: the DTO mapping (and any contact choice) is the caller's. */
    public record LoadedPlayer(
            PlayerProfile profile,
            Person person,
            Integer shirt,
            Integer battingPosition,
            PlayingRole role,
            boolean twelfth,
            boolean captain,
            boolean keeper) {}

    /** The line-up, captain and keeper of one side; captain and keeper are null when not set or not resolvable. */
    public record Loaded(List<LoadedPlayer> players, LoadedPlayer captain, LoadedPlayer keeper) {
        public static Loaded empty() {
            return new Loaded(List.of(), null, null);
        }
    }

    private final MatchSidePlayerRepository sidePlayerRepository;
    private final MatchSquadMemberRepository matchSquadRepository;
    private final TeamSquadMemberRepository teamSquadRepository;
    private final PlayerProfileRepository profileRepository;
    private final PersonRepository personRepository;

    public SideLineupLoader(
            MatchSidePlayerRepository sidePlayerRepository,
            MatchSquadMemberRepository matchSquadRepository,
            TeamSquadMemberRepository teamSquadRepository,
            PlayerProfileRepository profileRepository,
            PersonRepository personRepository) {
        this.sidePlayerRepository = sidePlayerRepository;
        this.matchSquadRepository = matchSquadRepository;
        this.teamSquadRepository = teamSquadRepository;
        this.profileRepository = profileRepository;
        this.personRepository = personRepository;
    }

    /** The XI in batting order, then the twelfth man; empty with no saved side. */
    public Loaded load(Match m, UUID teamId, MatchSide side) {
        if (side == null) {
            return Loaded.empty();
        }
        List<MatchSidePlayer> rows = new ArrayList<>(sidePlayerRepository.findByMatchSideIdOrderByBattingOrderAsc(side.getId()));
        rows.sort(Comparator.comparing(MatchSidePlayer::getBattingOrder, Comparator.nullsLast(Comparator.naturalOrder())));
        UUID twelfth = side.getTwelfthManPlayerId();

        Set<UUID> profileIds = new HashSet<>();
        rows.forEach(r -> profileIds.add(r.getPlayerProfileId()));
        if (twelfth != null) {
            profileIds.add(twelfth);
        }
        if (side.getCaptainPlayerId() != null) {
            profileIds.add(side.getCaptainPlayerId());
        }
        if (side.getWicketKeeperPlayerId() != null) {
            profileIds.add(side.getWicketKeeperPlayerId());
        }
        Map<UUID, PlayerProfile> profiles = profilesById(profileIds);
        Map<UUID, Person> people = peopleOf(profiles.values());
        Map<UUID, Integer> matchShirts = new HashMap<>();
        for (MatchSquadMember member : matchSquadRepository.findByMatchIdAndTeamId(m.getId(), teamId)) {
            if (member.getJerseyNumber() != null) {
                matchShirts.put(member.getPlayerProfileId(), member.getJerseyNumber());
            }
        }
        Map<UUID, Integer> seasonShirts = new HashMap<>();
        for (TeamSquadMember member : teamSquadRepository.findByTeamIdAndSeasonId(teamId, m.getSeasonId())) {
            if (member.getJerseyNumber() != null) {
                seasonShirts.put(member.getPlayerProfileId(), member.getJerseyNumber());
            }
        }

        List<LoadedPlayer> players = new ArrayList<>();
        Set<UUID> listed = new HashSet<>();
        for (MatchSidePlayer row : rows) {
            if (listed.add(row.getPlayerProfileId())) {
                LoadedPlayer player = player(row.getPlayerProfileId(), row.getBattingOrder(), row.getRole(), false, side,
                        profiles, people, matchShirts, seasonShirts);
                if (player != null) {
                    players.add(player);
                }
            }
        }
        if (twelfth != null && listed.add(twelfth)) {
            LoadedPlayer player = player(twelfth, null, null, true, side, profiles, people, matchShirts, seasonShirts);
            if (player != null) {
                players.add(player);
            }
        }
        LoadedPlayer captain = side.getCaptainPlayerId() == null ? null
                : player(side.getCaptainPlayerId(), battingOrderOf(rows, side.getCaptainPlayerId()), null,
                        side.getCaptainPlayerId().equals(twelfth), side, profiles, people, matchShirts, seasonShirts);
        LoadedPlayer keeper = side.getWicketKeeperPlayerId() == null ? null
                : player(side.getWicketKeeperPlayerId(), battingOrderOf(rows, side.getWicketKeeperPlayerId()), null,
                        side.getWicketKeeperPlayerId().equals(twelfth), side, profiles, people, matchShirts, seasonShirts);
        return new Loaded(players, captain, keeper);
    }

    private static Integer battingOrderOf(List<MatchSidePlayer> rows, UUID profileId) {
        return rows.stream().filter(r -> r.getPlayerProfileId().equals(profileId)).map(MatchSidePlayer::getBattingOrder)
                .findFirst().orElse(null);
    }

    /** One player with the shirt (match, then season, then standing number); null when the profile or person is missing. */
    private static LoadedPlayer player(
            UUID profileId, Integer battingPosition, PlayingRole role, boolean twelfth, MatchSide side,
            Map<UUID, PlayerProfile> profiles, Map<UUID, Person> people, Map<UUID, Integer> matchShirts,
            Map<UUID, Integer> seasonShirts) {
        PlayerProfile profile = profiles.get(profileId);
        Person person = profile == null ? null : people.get(profile.getPersonId());
        if (profile == null || person == null) {
            return null;
        }
        Integer shirt = Optional.ofNullable(matchShirts.get(profileId))
                .or(() -> Optional.ofNullable(seasonShirts.get(profileId)))
                .orElse(profile.getJerseyNumber());
        return new LoadedPlayer(profile, person, shirt, battingPosition, role, twelfth,
                profileId.equals(side.getCaptainPlayerId()), profileId.equals(side.getWicketKeeperPlayerId()));
    }

    private Map<UUID, PlayerProfile> profilesById(Collection<UUID> ids) {
        return ids.isEmpty() ? Map.of()
                : profileRepository.findAllById(ids).stream().collect(Collectors.toMap(PlayerProfile::getId, Function.identity()));
    }

    private Map<UUID, Person> peopleOf(Collection<PlayerProfile> profiles) {
        Set<UUID> ids = profiles.stream().map(PlayerProfile::getPersonId).collect(Collectors.toSet());
        return ids.isEmpty() ? Map.of()
                : personRepository.findAllById(ids).stream().collect(Collectors.toMap(Person::getId, Function.identity()));
    }
}
