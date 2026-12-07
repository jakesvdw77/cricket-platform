package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** docs/specs/171 Test Plan, unit tier: a follower share-link token is random, URL-safe, and only its hash is ever stored. */
class FollowInviteTokensTest {

    @Test
    void aTokenIsLongRandomAndUrlSafe() {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 200; i++) {
            String token = FollowInviteTokens.generate();
            assertThat(token).matches("[A-Za-z0-9_-]{43}"); // 32 bytes, URL-safe base64, no padding
            assertThat(seen.add(token)).as("tokens never repeat").isTrue();
        }
    }

    @Test
    void theHashIsSixtyFourLowercaseHexCharactersAndIsNeverTheTokenItself() {
        String token = FollowInviteTokens.generate();

        String hash = FollowInviteTokens.hash(token);

        assertThat(hash).matches("[0-9a-f]{64}").isNotEqualTo(token).doesNotContain(token);
    }

    @Test
    void theHashIsStableAndKnownSha256() {
        assertThat(FollowInviteTokens.hash("abc")).isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assertThat(FollowInviteTokens.hash("abc")).isEqualTo(FollowInviteTokens.hash("abc"));
        assertThat(FollowInviteTokens.hash("abc")).isNotEqualTo(FollowInviteTokens.hash("abd"));
    }

    @Test
    void anyOddInputStillHashesAndSimplyMatchesNothing() {
        assertThat(FollowInviteTokens.hash(null)).isEqualTo(FollowInviteTokens.hash(""));
        assertThat(FollowInviteTokens.hash("not a token \u0000 ../")).matches("[0-9a-f]{64}");
    }
}
