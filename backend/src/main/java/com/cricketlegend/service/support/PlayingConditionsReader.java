package com.cricketlegend.service.support;

import com.cricketlegend.domain.League;
import com.cricketlegend.domain.LeaguePlayingConditions;
import com.cricketlegend.dto.TeamManagerPlayingConditionsDto;
import com.cricketlegend.mapper.MyLeagueMapper;
import com.cricketlegend.repository.LeaguePlayingConditionsRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * docs/specs/164 rule 19 and docs/specs/165 rule 16: the playing conditions of one league and season as the match views show
 * them, in one place. Public league rules, no personal data, no access rule of their own (the caller already authorised).
 */
@Component
public class PlayingConditionsReader {

    private final LeaguePlayingConditionsRepository conditionsRepository;
    private final MyLeagueMapper leagueMapper;

    public PlayingConditionsReader(LeaguePlayingConditionsRepository conditionsRepository, MyLeagueMapper leagueMapper) {
        this.conditionsRepository = conditionsRepository;
        this.leagueMapper = leagueMapper;
    }

    /** One league and season's conditions; the league is null for a friendly, the conditions null when none are saved. */
    public TeamManagerPlayingConditionsDto conditionsFor(League league, UUID seasonId, String seasonLabel) {
        if (league == null) {
            return new TeamManagerPlayingConditionsDto(null, seasonLabel, null, null);
        }
        Optional<LeaguePlayingConditions> found = conditionsRepository.findByLeagueIdAndSeasonId(league.getId(), seasonId);
        return new TeamManagerPlayingConditionsDto(
                league.getName(), seasonLabel, found.map(LeaguePlayingConditions::getUploadedAt).orElse(null),
                found.map(leagueMapper::toConditions).orElse(null));
    }
}
