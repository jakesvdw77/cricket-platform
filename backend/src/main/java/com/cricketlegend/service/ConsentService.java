package com.cricketlegend.service;

import com.cricketlegend.dto.AcceptConsentRequest;
import com.cricketlegend.dto.ConsentAcceptanceDto;
import com.cricketlegend.dto.ConsentStatusDto;
import org.springframework.security.core.Authentication;

/** docs/specs/168-consent-and-waiver.md: the caller's own consent, never another person's. */
public interface ConsentService {

    /** Whether the caller must accept the current document. Not required when switched off or the caller has no person yet. */
    ConsentStatusDto status(Authentication authentication);

    /** Records the caller's acceptance of the current version; a repeat returns the first record. */
    ConsentAcceptanceDto accept(Authentication authentication, AcceptConsentRequest request);
}
