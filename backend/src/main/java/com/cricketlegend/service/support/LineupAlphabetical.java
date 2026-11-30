package com.cricketlegend.service.support;

import java.text.Normalizer;
import java.util.Locale;

/**
 * docs/specs/163-announce-lineup-order.md: the sort key of an alphabetical line-up, surname then first name, case and
 * accent insensitive. It is built from the real names, so a junior shown as initials ("J. Smith") still sorts under
 * Smith and the list does not move when the initials rule changes. Pure.
 */
public final class LineupAlphabetical {

    private LineupAlphabetical() {}

    public static String key(String firstName, String lastName) {
        return fold(lastName) + '\u0000' + fold(firstName);
    }

    private static String fold(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
    }
}
