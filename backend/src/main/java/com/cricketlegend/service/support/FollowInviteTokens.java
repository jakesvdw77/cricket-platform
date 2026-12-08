package com.cricketlegend.service.support;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * docs/specs/171: the share-link token of a follower invitation. Random (32 bytes, URL-safe), shown once to the person who
 * made it; only its SHA-256 hex is stored, so a database copy cannot be turned back into a working link. Pure apart from the
 * random source; never logged.
 */
public final class FollowInviteTokens {

    private static final int BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

    private FollowInviteTokens() {}

    public static String generate() {
        byte[] bytes = new byte[BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** The 64-character lowercase hex SHA-256 of the token; any input, however odd, hashes (it then simply matches nothing). */
    public static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest((token == null ? "" : token).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
