package com.cricketlegend.controller;

import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.dto.MessageAudiencesDto;
import com.cricketlegend.dto.MessageDto;
import com.cricketlegend.dto.MessageRecipientDto;
import com.cricketlegend.dto.MessageSummaryDto;
import com.cricketlegend.dto.SendMessageRequest;
import com.cricketlegend.service.MessageService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/161-communication.md: the manager side of messages to players. Reading needs {@code COMMUNICATION_VIEW}
 * (the service narrows rows to the caller's reach, rule 6), sending needs {@code COMMUNICATION_SEND}. Delete is open to
 * any View holder here because the service applies rule 7 (the sender, or full Send access over the audience), and a
 * former sender whose role dropped to View can still delete their own message.
 */
@RestController
@RequestMapping("/api/v1/manage/clubs/{clubId}/messages")
class MessageController {

    private final MessageService messageService;

    MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_VIEW)")
    @GetMapping
    ResponseEntity<Page<MessageSummaryDto>> list(
            Authentication authentication,
            @PathVariable UUID clubId,
            @RequestParam(required = false) MessageAudienceType audienceType,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return noStore(messageService.list(authentication, clubId, audienceType, q, page, size));
    }

    // Declared before the {messageId} route; "audiences" is not a UUID so the two never collide.
    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_SEND)")
    @GetMapping("/audiences")
    ResponseEntity<MessageAudiencesDto> audiences(Authentication authentication, @PathVariable UUID clubId) {
        return noStore(messageService.audiences(authentication, clubId));
    }

    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_VIEW)")
    @GetMapping("/{messageId}")
    ResponseEntity<MessageDto> get(Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID messageId) {
        return noStore(messageService.get(authentication, clubId, messageId));
    }

    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_VIEW)")
    @GetMapping("/{messageId}/recipients")
    ResponseEntity<Page<MessageRecipientDto>> recipients(
            Authentication authentication,
            @PathVariable UUID clubId,
            @PathVariable UUID messageId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return noStore(messageService.recipients(authentication, clubId, messageId, status, page, size));
    }

    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_SEND)")
    @PostMapping
    ResponseEntity<MessageSummaryDto> send(
            Authentication authentication, @PathVariable UUID clubId, @Valid @RequestBody SendMessageRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(messageService.send(authentication, clubId, request));
    }

    @PreAuthorize("@access.can(authentication, #clubId, T(com.cricketlegend.domain.Permission).COMMUNICATION_VIEW)")
    @DeleteMapping("/{messageId}")
    ResponseEntity<Void> delete(Authentication authentication, @PathVariable UUID clubId, @PathVariable UUID messageId) {
        messageService.delete(authentication, clubId, messageId);
        return ResponseEntity.noContent().build();
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
