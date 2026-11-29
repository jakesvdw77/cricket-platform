package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** docs/specs/161-communication.md: the one LIKE pattern rule of both message searches. */
class MessageSearchPatternTest {

    @Test
    void blankOrNullMatchesEverything() {
        assertThat(MessageSearchPattern.contains(null)).isEqualTo("%");
        assertThat(MessageSearchPattern.contains("")).isEqualTo("%");
        assertThat(MessageSearchPattern.contains("   ")).isEqualTo("%");
    }

    @Test
    void textIsTrimmedLowerCasedAndWrapped() {
        assertThat(MessageSearchPattern.contains("  Kit Day ")).isEqualTo("%kit day%");
    }

    @Test
    void percentUnderscoreAndTheEscapeCharacterAreEscapedSoTheyMatchLiterally() {
        assertThat(MessageSearchPattern.contains("100%")).isEqualTo("%100!%%");
        assertThat(MessageSearchPattern.contains("a_b")).isEqualTo("%a!_b%");
        assertThat(MessageSearchPattern.contains("wow!")).isEqualTo("%wow!!%");
        // the escape character is escaped first, so the escapes added for % and _ are not doubled
        assertThat(MessageSearchPattern.contains("!%_")).isEqualTo("%!!!%!_%");
    }
}
