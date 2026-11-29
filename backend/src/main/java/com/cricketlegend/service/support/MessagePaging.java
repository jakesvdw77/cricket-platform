package com.cricketlegend.service.support;

import org.springframework.data.domain.PageRequest;

/**
 * The one paging rule of both message lists (docs/specs/161-communication.md): page 0-based, size default 20 and never
 * above 50. The sort is fixed in the queries (newest first, then id), so the request carries none.
 */
public final class MessagePaging {

    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 50;

    private MessagePaging() {}

    public static PageRequest of(Integer page, Integer size) {
        int safePage = page == null || page < 0 ? 0 : page;
        int safeSize = size == null || size < 1 ? DEFAULT_SIZE : Math.min(size, MAX_SIZE);
        return PageRequest.of(safePage, safeSize);
    }
}
