package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;

/** docs/specs/161-communication.md: page 0-based, size default 20, never above 50. */
class MessagePagingTest {

    @Test
    void defaultsToTheFirstPageOfTwenty() {
        PageRequest request = MessagePaging.of(null, null);
        assertThat(request.getPageNumber()).isZero();
        assertThat(request.getPageSize()).isEqualTo(20);
    }

    @Test
    void sizeIsCappedAtFiftyAndANonPositiveSizeFallsBackToTwenty() {
        assertThat(MessagePaging.of(0, 50).getPageSize()).isEqualTo(50);
        assertThat(MessagePaging.of(0, 51).getPageSize()).isEqualTo(50);
        assertThat(MessagePaging.of(0, 10_000).getPageSize()).isEqualTo(50);
        assertThat(MessagePaging.of(0, 0).getPageSize()).isEqualTo(20);
        assertThat(MessagePaging.of(0, -5).getPageSize()).isEqualTo(20);
        assertThat(MessagePaging.of(0, 7).getPageSize()).isEqualTo(7);
    }

    @Test
    void aNegativePageIsTheFirstPageAndThePageIsPassedThrough() {
        assertThat(MessagePaging.of(-3, 20).getPageNumber()).isZero();
        assertThat(MessagePaging.of(2, 20).getPageNumber()).isEqualTo(2);
    }

    @Test
    void theRequestCarriesNoSortBecauseTheQueriesFixIt() {
        assertThat(MessagePaging.of(1, 20).getSort().isUnsorted()).isTrue();
    }
}
