package com.cricketlegend.dto;

import java.util.UUID;

/**
 * A recent published match result on the manager overview: the match to open and one line to show, e.g.
 * "Paarl Heat v Irene Veterans: Paarl Heat won by 9 wickets".
 */
public record OverviewResultDto(UUID matchId, String summary) {
}
