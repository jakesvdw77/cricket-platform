package com.cricketlegend.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** docs/specs/171: a follow share link's token (a credential carried in the path) never reaches a log line. */
class RequestPathRedactionTest {

    @Test
    void aFollowInviteTokenIsReplacedInEveryFollowInvitePath() {
        assertThat(RequestCorrelationFilter.redact("/api/v1/me/follow-invites/abcDEF123_-xyz"))
                .isEqualTo("/api/v1/me/follow-invites/<token>");
        assertThat(RequestCorrelationFilter.redact("/api/v1/me/follow-invites/abcDEF123_-xyz/accept"))
                .isEqualTo("/api/v1/me/follow-invites/<token>/accept");
    }

    @Test
    void otherPathsAreLeftAsTheyAre() {
        assertThat(RequestCorrelationFilter.redact("/api/v1/me/players/123/matches/456")).isEqualTo("/api/v1/me/players/123/matches/456");
        assertThat(RequestCorrelationFilter.redact("/api/v1/me/players/123/follow-invites")).isEqualTo("/api/v1/me/players/123/follow-invites");
        assertThat(RequestCorrelationFilter.redact(null)).isNull();
    }
}
