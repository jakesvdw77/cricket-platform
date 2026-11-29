package com.cricketlegend.service.support;

import java.util.Locale;

/**
 * The one LIKE pattern rule of both message searches (docs/specs/161-communication.md): the user's text is matched
 * literally, lower-cased, so {@code %}, {@code _} and the escape character are escaped. Every query using it must say
 * {@code escape '!'}.
 */
public final class MessageSearchPattern {

    public static final char LIKE_ESCAPE = '!';

    private MessageSearchPattern() {}

    /** {@code %text%} with the text literal; {@code %} (match all) when the text is null or blank. */
    public static String contains(String q) {
        String text = q == null ? "" : q.strip();
        if (text.isEmpty()) {
            return "%";
        }
        String escaped = text.toLowerCase(Locale.ROOT)
                .replace("" + LIKE_ESCAPE, "" + LIKE_ESCAPE + LIKE_ESCAPE)
                .replace("%", LIKE_ESCAPE + "%")
                .replace("_", LIKE_ESCAPE + "_");
        return "%" + escaped + "%";
    }
}
