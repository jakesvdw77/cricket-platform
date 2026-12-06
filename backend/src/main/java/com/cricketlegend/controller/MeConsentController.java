package com.cricketlegend.controller;

import com.cricketlegend.dto.AcceptConsentRequest;
import com.cricketlegend.dto.ConsentAcceptanceDto;
import com.cricketlegend.dto.ConsentStatusDto;
import com.cricketlegend.service.ConsentService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * docs/specs/168-consent-and-waiver.md. Like the other {@code /api/v1/me/**} controllers it carries no annotation: the URL is
 * "authenticated" and the caller is resolved from the token in the service, never from the request. Every response is
 * {@code Cache-Control: private, no-store}.
 */
@RestController
@RequestMapping("/api/v1/me/consent")
class MeConsentController {

    private final ConsentService consentService;

    MeConsentController(ConsentService consentService) {
        this.consentService = consentService;
    }

    @GetMapping
    ResponseEntity<ConsentStatusDto> status(Authentication authentication) {
        return noStore(consentService.status(authentication));
    }

    @PostMapping
    ResponseEntity<ConsentAcceptanceDto> accept(Authentication authentication, @RequestBody AcceptConsentRequest request) {
        return noStore(consentService.accept(authentication, request));
    }

    private <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }
}
