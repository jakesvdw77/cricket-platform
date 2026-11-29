package com.cricketlegend.service;

import com.cricketlegend.dto.MyMessageDto;
import com.cricketlegend.dto.MyMessagesMarkedDto;
import com.cricketlegend.dto.MyMessagesSummaryDto;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/161-communication.md: the Player Hub side. Authorised only through {@code MyPlayerAccess.resolve} (rule 8);
 * the player comes from the resolved key, never from the request.
 */
public interface MyMessageService {

    /** {@code filter} is {@code all} (default) or {@code unread}; anything else is a 400. */
    Page<MyMessageDto> list(Authentication authentication, String playerKey, String filter, Integer page, Integer size);

    MyMessagesSummaryDto summary(Authentication authentication, String playerKey);

    /** Idempotent; 404 when the player is not a recipient or the message is deleted. */
    void markRead(Authentication authentication, String playerKey, UUID messageId);

    MyMessagesMarkedDto markAllRead(Authentication authentication, String playerKey);
}
