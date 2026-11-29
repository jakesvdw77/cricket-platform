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

    /**
     * {@code scope} is {@code recent} (default: unread of any age plus the last 30 days) or {@code history} (everything);
     * anything else is a 400. {@code q} is an optional case-insensitive subject/body search (blank = none, over 100
     * characters is a 400) applied to both scopes.
     */
    Page<MyMessageDto> list(
            Authentication authentication, String playerKey, String scope, String q, Integer page, Integer size);

    MyMessagesSummaryDto summary(Authentication authentication, String playerKey);

    /** Idempotent; 404 when the player is not a recipient or the message is deleted. */
    void markRead(Authentication authentication, String playerKey, UUID messageId);

    /** Marks every unread, undeleted message of the held player read and returns how many. */
    MyMessagesMarkedDto markAllRead(Authentication authentication, String playerKey);

    /** One message as the list shows it (same audience label and read flag); 404 when the player is not a recipient or it is deleted. */
    MyMessageDto get(Authentication authentication, String playerKey, UUID messageId);
}
