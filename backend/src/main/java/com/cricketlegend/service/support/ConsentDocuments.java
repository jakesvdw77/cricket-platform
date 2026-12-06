package com.cricketlegend.service.support;

import com.cricketlegend.dto.ConsentCheckboxDto;
import com.cricketlegend.dto.ConsentDocumentDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * docs/specs/168-consent-and-waiver.md: the versioned consent text shipped with the application
 * ({@code consent/platform-terms-v1.md} for the body, {@code consent/platform-terms-v1.json} for the title and tick labels).
 * {@link #CURRENT_VERSION} is the single place the current version is named; changing the wording means new files and a bumped
 * constant. The text is read once and never logged.
 */
@Component
public class ConsentDocuments {

    public static final String DOCUMENT_KEY = "PLATFORM_TERMS";
    /** The one current version; also the suffix of the resource files. */
    public static final String CURRENT_VERSION = "1";

    private final ConsentDocumentDto current;

    public ConsentDocuments(ObjectMapper objectMapper) {
        this.current = load(objectMapper);
    }

    public ConsentDocumentDto current() {
        return current;
    }

    private static ConsentDocumentDto load(ObjectMapper objectMapper) {
        String base = "consent/platform-terms-v" + CURRENT_VERSION;
        try (InputStream md = new ClassPathResource(base + ".md").getInputStream();
                InputStream json = new ClassPathResource(base + ".json").getInputStream()) {
            String body = new String(md.readAllBytes(), StandardCharsets.UTF_8);
            JsonNode meta = objectMapper.readTree(json);
            List<ConsentCheckboxDto> boxes = new ArrayList<>();
            for (JsonNode box : meta.get("checkboxes")) {
                boxes.add(new ConsentCheckboxDto(box.get("id").asText(), box.get("label").asText()));
            }
            return new ConsentDocumentDto(DOCUMENT_KEY, CURRENT_VERSION, meta.get("title").asText(), body, List.copyOf(boxes));
        } catch (IOException e) {
            throw new UncheckedIOException("Consent document could not be read", e);
        }
    }
}
