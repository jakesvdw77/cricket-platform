package com.cricketlegend.mapper;

import com.cricketlegend.domain.Message;
import com.cricketlegend.dto.MessageDto;
import com.cricketlegend.dto.MessageRecipientDto;
import com.cricketlegend.dto.MessageSummaryDto;
import com.cricketlegend.repository.MessageRecipientView;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.Named;

/**
 * docs/specs/161-communication.md: a {@link Message} to the manager DTOs. The sender name, read counts and the delete
 * flag are worked out by the service for a whole page at once (no query per row) and passed in.
 */
@Mapper(componentModel = "spring")
public interface MessageMapper {

    int SNIPPET_LENGTH = 140;

    @Mapping(target = "snippet", source = "message.body", qualifiedByName = "snippet")
    @Mapping(target = "id", source = "message.id")
    @Mapping(target = "subject", source = "message.subject")
    @Mapping(target = "audienceType", source = "message.audienceType")
    @Mapping(target = "audienceLabel", source = "message.audienceLabel")
    @Mapping(target = "sentAt", source = "message.sentAt")
    MessageSummaryDto toSummary(Message message, String sentByName, long recipientCount, long readCount, boolean canDelete);

    @Mapping(target = "id", source = "message.id")
    @Mapping(target = "subject", source = "message.subject")
    @Mapping(target = "body", source = "message.body")
    @Mapping(target = "audienceType", source = "message.audienceType")
    @Mapping(target = "audienceLabel", source = "message.audienceLabel")
    @Mapping(target = "sentAt", source = "message.sentAt")
    MessageDto toDto(Message message, String sentByName, long recipientCount, long readCount, boolean canDelete);

    @Mapping(target = "playerName", source = "playerName")
    @Mapping(target = "playerProfileId", source = "view.playerProfileId")
    @Mapping(target = "readAt", source = "view.readAt")
    @Mapping(target = "read", expression = "java(view.getReadAt() != null)")
    MessageRecipientDto toRecipientDto(MessageRecipientView view, String playerName);

    /** The first non-empty line of the body, cut to {@link #SNIPPET_LENGTH} characters. */
    @Named("snippet")
    default String snippet(String body) {
        if (body == null) {
            return "";
        }
        String firstLine = body.lines().map(String::strip).filter(line -> !line.isEmpty()).findFirst().orElse("");
        return firstLine.length() <= SNIPPET_LENGTH ? firstLine : firstLine.substring(0, SNIPPET_LENGTH);
    }
}
