package com.cricketlegend.service.support;

import com.cricketlegend.exception.ValidationException;
import java.util.ArrayList;
import java.util.List;

/**
 * docs/specs/164-team-manager.md rule 17: the notes of an assignment are plain bullet text, one bullet per stored line, at most
 * {@link #MAX_BULLETS} bullets of {@link #MAX_LENGTH} characters. Pure: no Spring, no repository.
 */
public final class TeamManagerNotes {

    public static final int MAX_BULLETS = 10;
    public static final int MAX_LENGTH = 200;

    private TeamManagerNotes() {}

    /** The stored text for these bullets (trimmed, blanks dropped, inner line breaks collapsed); null when none remain. */
    public static String toStored(List<String> bullets) {
        List<String> cleaned = new ArrayList<>();
        if (bullets != null) {
            for (String bullet : bullets) {
                if (bullet == null) {
                    continue;
                }
                String text = bullet.replaceAll("\\s+", " ").trim();
                if (text.isEmpty()) {
                    continue;
                }
                if (text.length() > MAX_LENGTH) {
                    throw new ValidationException("A note can be at most " + MAX_LENGTH + " characters");
                }
                cleaned.add(text);
            }
        }
        if (cleaned.size() > MAX_BULLETS) {
            throw new ValidationException("There can be at most " + MAX_BULLETS + " notes");
        }
        return cleaned.isEmpty() ? null : String.join("\n", cleaned);
    }

    /** The bullets of a stored text, in order; empty when there are none. */
    public static List<String> fromStored(String stored) {
        if (stored == null || stored.isBlank()) {
            return List.of();
        }
        List<String> bullets = new ArrayList<>();
        for (String line : stored.split("\n")) {
            if (!line.isBlank()) {
                bullets.add(line);
            }
        }
        return List.copyOf(bullets);
    }
}
