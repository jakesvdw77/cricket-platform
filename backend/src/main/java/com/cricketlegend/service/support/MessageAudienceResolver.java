package com.cricketlegend.service.support;

import com.cricketlegend.config.AccessService;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerSection;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.exception.MessageAudienceEmptyException;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.PlayerSectionRepository;
import com.cricketlegend.repository.SeasonRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * The one place a message audience becomes a list of players (docs/specs/161-communication.md rules 1 and 2): the club's
 * active players, a section and everything beneath it, a team's squad for the club's current season
 * ({@link SeasonResolution#currentSeasonId}), or one player. Only active players of the club are ever returned, and an
 * audience with nobody in it is refused with {@link MessageAudienceEmptyException}. It does not check access.
 */
@Component
public class MessageAudienceResolver {

    private final PlayerProfileRepository playerProfileRepository;
    private final PlayerSectionRepository playerSectionRepository;
    private final TeamSquadMemberRepository teamSquadMemberRepository;
    private final SeasonRepository seasonRepository;
    private final AccessService accessService;

    public MessageAudienceResolver(
            PlayerProfileRepository playerProfileRepository,
            PlayerSectionRepository playerSectionRepository,
            TeamSquadMemberRepository teamSquadMemberRepository,
            SeasonRepository seasonRepository,
            AccessService accessService) {
        this.playerProfileRepository = playerProfileRepository;
        this.playerSectionRepository = playerSectionRepository;
        this.teamSquadMemberRepository = teamSquadMemberRepository;
        this.seasonRepository = seasonRepository;
        this.accessService = accessService;
    }

    /** The distinct active players of {@code clubId} the audience reaches; never empty. */
    public List<UUID> resolve(UUID clubId, MessageAudienceType type, UUID sectionId, UUID teamId, UUID playerProfileId) {
        Set<UUID> candidates =
                switch (type) {
                    case CLUB -> null;
                    case SECTION -> sectionPlayers(clubId, sectionId);
                    case TEAM -> teamPlayers(clubId, teamId);
                    case PLAYER -> new LinkedHashSet<>(List.of(playerProfileId));
                };
        List<UUID> players = activePlayers(clubId, candidates);
        if (players.isEmpty()) {
            throw new MessageAudienceEmptyException();
        }
        return players;
    }

    private Set<UUID> sectionPlayers(UUID clubId, UUID sectionId) {
        Set<UUID> sections = accessService.sectionAndDescendantIds(clubId, sectionId);
        Set<UUID> ids = new LinkedHashSet<>();
        for (PlayerSection tag : playerSectionRepository.findBySectionIdIn(sections)) {
            ids.add(tag.getPlayerProfileId());
        }
        return ids;
    }

    private Set<UUID> teamPlayers(UUID clubId, UUID teamId) {
        UUID seasonId = SeasonResolution.currentSeasonId(seasonRepository.findByClubId(clubId));
        Set<UUID> ids = new LinkedHashSet<>();
        if (seasonId == null) {
            return ids;
        }
        for (TeamSquadMember member : teamSquadMemberRepository.findByTeamIdAndSeasonId(teamId, seasonId)) {
            ids.add(member.getPlayerProfileId());
        }
        return ids;
    }

    /** The active profiles of this club among {@code candidates} (null means the whole club), in a stable order. */
    private List<UUID> activePlayers(UUID clubId, Collection<UUID> candidates) {
        List<PlayerProfile> profiles = candidates == null
                ? playerProfileRepository.findByClubId(clubId)
                : candidates.isEmpty() ? List.of() : playerProfileRepository.findAllById(candidates);
        return profiles.stream()
                .filter(p -> p.isActive() && clubId.equals(p.getClubId()))
                .map(PlayerProfile::getId)
                .distinct()
                .sorted()
                .toList();
    }
}
