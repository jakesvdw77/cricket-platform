package com.cricketlegend.repository;

import com.cricketlegend.domain.MessageAudienceType;
import java.time.Instant;
import java.util.UUID;

/** One message as one player's inbox row: the message and that player's {@code readAt} (docs/specs/161). */
public interface MyMessageView {

    UUID getId();

    String getSubject();

    String getBody();

    MessageAudienceType getAudienceType();

    String getAudienceLabel();

    Instant getSentAt();

    Instant getReadAt();
}
