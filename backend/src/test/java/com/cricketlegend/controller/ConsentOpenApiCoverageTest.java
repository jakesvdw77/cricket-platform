package com.cricketlegend.controller;

import static org.assertj.core.api.Assertions.assertThat;

import com.cricketlegend.AbstractIntegrationTest;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;

/** docs/specs/168 Test Plan, contract tier: the consent routes and schemas are in the hand-maintained openapi.yaml. */
@SpringBootTest
@Import(AbstractIntegrationTest.class)
class ConsentOpenApiCoverageTest {

    @Autowired @Qualifier("requestMappingHandlerMapping") private RequestMappingHandlerMapping handlerMapping;

    @SuppressWarnings("unchecked")
    private static Map<String, Object> root() throws IOException {
        Path file = Files.exists(Path.of("openapi", "openapi.yaml")) ? Path.of("openapi", "openapi.yaml")
                : Path.of("backend", "openapi", "openapi.yaml");
        return (Map<String, Object>) new Yaml().load(Files.readString(file));
    }

    @SuppressWarnings("unchecked")
    private static List<String> props(Map<String, Object> schemas, String name) {
        assertThat(schemas).as("schema " + name).containsKey(name);
        return new ArrayList<>(((Map<String, Object>) ((Map<String, Object>) schemas.get(name)).get("properties")).keySet());
    }

    @Test
    @SuppressWarnings("unchecked")
    void everyConsentRouteIsDocumentedWithItsMethod() throws Exception {
        Map<String, Object> paths = (Map<String, Object>) root().get("paths");
        List<String> missing = new ArrayList<>();
        int checked = 0;
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : handlerMapping.getHandlerMethods().entrySet()) {
            for (String pattern : entry.getKey().getPathPatternsCondition().getPatternValues()) {
                if (!pattern.contains("/me/consent")) {
                    continue;
                }
                for (var method : entry.getKey().getMethodsCondition().getMethods()) {
                    checked++;
                    Map<String, Object> item = (Map<String, Object>) paths.get(pattern);
                    if (item == null || !item.containsKey(method.name().toLowerCase())) {
                        missing.add(method + " " + pattern);
                    }
                }
            }
        }
        assertThat(checked).as("GET and POST").isEqualTo(2);
        assertThat(missing).isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void thePostDocumentsItsNotFoundAndBothRoutesTheirCacheControlHeader() throws Exception {
        Map<String, Object> item = (Map<String, Object>) ((Map<String, Object>) root().get("paths")).get("/api/v1/me/consent");
        for (String method : List.of("get", "post")) {
            Map<String, Object> responses = (Map<String, Object>) ((Map<String, Object>) item.get(method)).get("responses");
            Map<String, Object> ok = (Map<String, Object>) responses.get("200");
            assertThat(((Map<String, Object>) ok.get("headers"))).as(method + " 200 headers").containsKey("Cache-Control");
        }
        Map<String, Object> postResponses = (Map<String, Object>) ((Map<String, Object>) item.get("post")).get("responses");
        assertThat(postResponses).containsKey("404");
    }

    @Test
    @SuppressWarnings("unchecked")
    void theConsentSchemasListTheirFields() throws Exception {
        Map<String, Object> schemas = (Map<String, Object>) ((Map<String, Object>) root().get("components")).get("schemas");

        assertThat(props(schemas, "ConsentStatusDto")).containsExactlyInAnyOrder("required", "personKnown", "document");
        assertThat(props(schemas, "ConsentDocumentDto")).containsExactlyInAnyOrder("key", "version", "title", "bodyMarkdown", "checkboxes");
        assertThat(props(schemas, "ConsentCheckboxDto")).containsExactlyInAnyOrder("id", "label");
        assertThat(props(schemas, "ConsentAcceptanceDto")).containsExactlyInAnyOrder(
                "documentKey", "version", "termsAccepted", "nameVisibilityAccepted", "acceptedAt");
        assertThat(props(schemas, "AcceptConsentRequest")).containsExactlyInAnyOrder("version", "termsAccepted", "nameVisibilityAccepted");
    }
}
