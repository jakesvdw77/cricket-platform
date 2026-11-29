package com.cricketlegend.controller;

import com.cricketlegend.dto.MyMessageDto;
import com.cricketlegend.dto.MyMessagesMarkedDto;
import com.cricketlegend.dto.MyMessagesSummaryDto;
import com.cricketlegend.service.MyMessageService;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/161-communication.md: a held player's messages in the Player Hub, authorised only through
 * {@code MyPlayerAccess} in the service (404 for any other key, 403 for a suspended account), like
 * {@code MePlayerGalleryController}. Responses are {@code Cache-Control: private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me/players")
class MePlayerMessagesController {

    private final MyMessageService myMessageService;

    MePlayerMessagesController(MyMessageService myMessageService) {
        this.myMessageService = myMessageService;
    }

    @GetMapping("/{playerKey}/messages")
    ResponseEntity<Page<MyMessageDto>> list(
            Authentication authentication,
            @PathVariable String playerKey,
            @RequestParam(required = false) String scope,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return noStore(myMessageService.list(authentication, playerKey, scope, q, page, size));
    }

    @GetMapping("/{playerKey}/messages/summary")
    ResponseEntity<MyMessagesSummaryDto> summary(Authentication authentication, @PathVariable String playerKey) {
        return noStore(myMessageService.summary(authentication, playerKey));
    }

    @PostMapping("/{playerKey}/messages/{messageId}/read")
    ResponseEntity<Void> read(Authentication authentication, @PathVariable String playerKey, @PathVariable UUID messageId) {
        myMessageService.markRead(authentication, playerKey, messageId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{playerKey}/messages/read-all")
    ResponseEntity<MyMessagesMarkedDto> readAll(Authentication authentication, @PathVariable String playerKey) {
        return noStore(myMessageService.markAllRead(authentication, playerKey));
    }

    @GetMapping("/{playerKey}/messages/{messageId}")
    ResponseEntity<MyMessageDto> get(Authentication authentication, @PathVariable String playerKey, @PathVariable UUID messageId) {
        return noStore(myMessageService.get(authentication, playerKey, messageId));
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
