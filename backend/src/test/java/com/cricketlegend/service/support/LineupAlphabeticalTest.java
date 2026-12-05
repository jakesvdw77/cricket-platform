package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Comparator;
import java.util.List;
import org.junit.jupiter.api.Test;

class LineupAlphabeticalTest {

    private static List<String> sorted(String... firstAndLast) {
        return java.util.stream.IntStream.range(0, firstAndLast.length / 2)
                .mapToObj(i -> new String[] {firstAndLast[2 * i], firstAndLast[2 * i + 1]})
                .sorted(Comparator.comparing(name -> LineupAlphabetical.key(name[0], name[1])))
                .map(name -> name[0] + " " + name[1])
                .toList();
    }

    @Test
    void sortsBySurnameThenFirstName() {
        assertThat(sorted("Zed", "Adams", "Ann", "Zulu", "Bob", "Adams")).containsExactly("Bob Adams", "Zed Adams", "Ann Zulu");
    }

    @Test
    void ignoresCaseAndAccents() {
        assertThat(sorted("Pierre", "du Plessis", "Eli", "Étienne", "Ann", "evans"))
                .containsExactly("Pierre du Plessis", "Eli Étienne", "Ann evans");
    }

    @Test
    void aSingleNameOrMissingNameStillSorts() {
        assertThat(LineupAlphabetical.key(null, "Smith")).isEqualTo(LineupAlphabetical.key("", "Smith"));
        assertThat(LineupAlphabetical.key("Madonna", null)).isLessThan(LineupAlphabetical.key("Ann", "Smith"));
    }
}
