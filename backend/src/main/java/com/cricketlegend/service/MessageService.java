package com.cricketlegend.service;

import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.dto.MessageAudiencesDto;
import com.cricketlegend.dto.MessageDto;
import com.cricketlegend.dto.MessageRecipientDto;
import com.cricketlegend.dto.MessageSummaryDto;
import com.cricketlegend.dto.SendMessageRequest;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.security.core.Authentication;

/**
 * docs/specs/161-communication.md: the manager side. The controller has checked the permission; the service narrows
 * every read to the caller's reach (rule 6) and checks every audience on send (rule 5) and on delete (rule 7).
 */
public interface MessageService {

    /** One page of the messages in the caller's reach, newest first; {@code audienceType} and {@code q} (subject) filter. */
    Page<MessageSummaryDto> list(
            Authentication authentication, UUID clubId, MessageAudienceType audienceType, String q, Integer page, Integer size);

    /** One message with its full body; 404 when deleted, of another club, or outside the caller's reach. */
    MessageDto get(Authentication authentication, UUID clubId, UUID messageId);

    /** What the caller may send to. */
    MessageAudiencesDto audiences(Authentication authentication, UUID clubId);

    /** Resolves the audience, stores the message and its recipients in one transaction. */
    MessageSummaryDto send(Authentication authentication, UUID clubId, SendMessageRequest request);

    /** Soft delete; 404 when already deleted or out of reach, 403 when rule 7 refuses. */
    void delete(Authentication authentication, UUID clubId, UUID messageId);

    /**
     * One page of a message's recipients with who has read it; {@code status} is all (default), read or unread (400 on
     * anything else). 404 for a deleted, other-club or out-of-reach message (rule 6).
     */
    Page<MessageRecipientDto> recipients(
            Authentication authentication, UUID clubId, UUID messageId, String status, Integer page, Integer size);
}
