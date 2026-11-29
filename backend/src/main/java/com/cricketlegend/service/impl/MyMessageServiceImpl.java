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

    static final String FILTER_UNREAD = "unread";
    static final String FILTER_ALL = "all";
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
    public Page<MyMessageDto> list(Authentication authentication, String playerKey, String filter, Integer page, Integer size) {
        HeldPlayer held = myPlayerAccess.resolve(authentication, playerKey);
        boolean unreadOnly = parseUnreadOnly(filter);
        return recipientRepository
                .findInbox(held.profile().getId(), unreadOnly, MessagePaging.of(page, size))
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

    private static boolean parseUnreadOnly(String filter) {
        if (filter == null || filter.isBlank() || FILTER_ALL.equals(filter)) {
            return false;
        }
        if (FILTER_UNREAD.equals(filter)) {
            return true;
        }
        throw new ValidationException("filter must be all or unread");
    }

    /** The one place the Hub read model is built: a player's own name is never shown back, so a direct message says "Direct". */
    private MyMessageDto toDto(MyMessageView row) {
        String label = row.getAudienceType() == MessageAudienceType.PLAYER ? DIRECT_LABEL : row.getAudienceLabel();
        return new MyMessageDto(row.getId(), row.getSubject(), row.getBody(), label, row.getSentAt(), row.getReadAt() != null);
    }
}
