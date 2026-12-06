package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

/** docs/specs/168: the loaded files agree with the constants, and an unapproved text warns once when consent is enabled. */
class ConsentDocumentsTest {

    private ListAppender<ILoggingEvent> capture() {
        Logger logger = (Logger) LoggerFactory.getLogger(ConsentDocuments.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        return appender;
    }

    private static void release(ListAppender<ILoggingEvent> appender) {
        ((Logger) LoggerFactory.getLogger(ConsentDocuments.class)).detachAppender(appender);
    }

    @Test
    void theShippedFilesLoadWithTheCodeKeyAndVersion() {
        ConsentDocuments documents = new ConsentDocuments(new ObjectMapper(), false);

        assertThat(documents.current().key()).isEqualTo(ConsentDocuments.DOCUMENT_KEY);
        assertThat(documents.current().version()).isEqualTo(ConsentDocuments.CURRENT_VERSION);
        assertThat(documents.current().checkboxes()).hasSize(2);
    }

    @Test
    void warnsOnceAtLoadWhenEnabledAndThePlaceholdersAreStillThere() {
        ListAppender<ILoggingEvent> appender = capture();
        try {
            new ConsentDocuments(new ObjectMapper(), true);

            assertThat(appender.list).hasSize(1);
            assertThat(appender.list.get(0).getLevel()).isEqualTo(Level.WARN);
            assertThat(appender.list.get(0).getFormattedMessage()).contains("must be approved");
        } finally {
            release(appender);
        }
    }

    @Test
    void staysQuietWhenSwitchedOff() {
        ListAppender<ILoggingEvent> appender = capture();
        try {
            new ConsentDocuments(new ObjectMapper(), false);

            assertThat(appender.list).isEmpty();
        } finally {
            release(appender);
        }
    }

    @Test
    void recognisesEveryPlaceholderMarkerAndNotCleanText() {
        for (String marker : new String[] {"[Lawyer: x]", "[company name, reg]", "see [link]", "write to [support address]"}) {
            assertThat(ConsentDocuments.hasPlaceholder("Some text " + marker)).as(marker).isTrue();
        }
        assertThat(ConsentDocuments.hasPlaceholder("Final approved wording.")).isFalse();
    }
}
