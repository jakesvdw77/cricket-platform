package com.cricketlegend.service.impl;

import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.dto.MyMessageDto;
import com.cricketlegend.dto.MyMessagesMarkedDto;
import com.cricketlegend.dto.MyMessagesSummaryDto;
import com.cricketlegend.exception.MessageNotFoundException;
import com.cricketlegend.exception.ValidationException;
import com.cricketlegend.repository.MessageRecipientRepository;
import com.cricketlegend.repository.MyMessageView;
import com.cricketlegend.service.MyMessageService;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MessagePaging;
import com.cricketlegend.service.support.MyPlayerAccess;
import com.cricketlegend.service.support.ServerClock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * docs/specs/161-communication.md: a held player's messages. Every method resolves the player through
 * {@link MyPlayerAccess#resolve} first (404 for a key the caller does not hold). Read is per player and the first open
 * wins (rule 4). Message text is never logged.
 */
@Service
class MyMessageServiceImpl implements MyMessageService {

    static final String SCOPE_RECENT = "recent";
    static final String SCOPE_HISTORY = "history";
    static final int RECENT_DAYS = 30;
    static final int MAX_QUERY_LENGTH = 100;
    static final char LIKE_ESCAPE = '!';
    static final String DIRECT_LABEL = "Direct";
    private static final Logger log = LoggerFactory.getLogger(MyMessageServiceImpl.class);

    private final MyPlayerAccess myPlayerAccess;
    private final MessageRecipientRepository recipientRepository;

    MyMessageServiceImpl(MyPlayerAccess myPlayerAccess, MessageRecipientRepository recipientRepository) {
        this.myPlayerAccess = myPlayerAccess;
        this.recipientRepository = recipientRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MyMessageDto> list(Authentication authentication, String playerKey, String scope, String q, Integer page, Integer size) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        boolean recentOnly = parseRecentOnly(scope);
        String pattern = toPattern(q);
        Instant since = ServerClock.now().minus(RECENT_DAYS, ChronoUnit.DAYS);
        return recipientRepository
                .findInbox(held.profile().getId(), recentOnly, since, pattern, MessagePaging.of(page, size))
                .map(this::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public MyMessagesSummaryDto summary(Authentication authentication, String playerKey) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        return new MyMessagesSummaryDto(recipientRepository.countUnread(held.profile().getId()));
    }

    @Override
    @Transactional
    public void markRead(Authentication authentication, String playerKey, UUID messageId) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        UUID playerId = held.profile().getId();
        if (!recipientRepository.existsActive(messageId, playerId)) {
            throw new MessageNotFoundException();
        }
        recipientRepository.markRead(messageId, playerId, ServerClock.now());
    }

    @Override
    @Transactional
    public MyMessagesMarkedDto markAllRead(Authentication authentication, String playerKey) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        int marked = recipientRepository.markAllRead(held.profile().getId(), ServerClock.now());
        log.info("Messages marked read: playerId={}, count={}", held.profile().getId(), marked);
        return new MyMessagesMarkedDto(marked);
    }

    private static boolean parseRecentOnly(String scope) {
        if (scope == null || scope.isBlank() || SCOPE_RECENT.equals(scope)) {
            return true;
        }
        if (SCOPE_HISTORY.equals(scope)) {
            return false;
        }
        throw new ValidationException("scope must be recent or history");
    }

    /** A lower-cased LIKE pattern with the user's text literal ({@code %}, {@code _} and the escape char escaped); blank matches all. */
    private static String toPattern(String q) {
        String text = q == null ? "" : q.strip();
        if (text.isEmpty()) {
            return "%";
        }
        if (text.length() > MAX_QUERY_LENGTH) {
            throw new ValidationException("q must be at most " + MAX_QUERY_LENGTH + " characters");
        }
        String escaped = text.toLowerCase(Locale.ROOT)
                .replace("" + LIKE_ESCAPE, "" + LIKE_ESCAPE + LIKE_ESCAPE)
                .replace("%", LIKE_ESCAPE + "%")
                .replace("_", LIKE_ESCAPE + "_");
        return "%" + escaped + "%";
    }

    /** The one place the Hub read model is built: a player's own name is never shown back, so a direct message says "Direct". */
    private MyMessageDto toDto(MyMessageView row) {
        String label = row.getAudienceType() == MessageAudienceType.PLAYER ? DIRECT_LABEL : row.getAudienceLabel();
        return new MyMessageDto(row.getId(), row.getSubject(), row.getBody(), label, row.getSentAt(), row.getReadAt() != null);
    }
}
