package com.jignesh.linksy.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RateLimitFilterTest {

    @Test
    void blocksTheTwentyFirstRequestInAMinute() throws Exception {
        RateLimitFilter filter = new RateLimitFilter();
        MockHttpServletResponse response = null;
        // 41 requests: even if the minute changes once, one window receives at least 21.
        boolean blocked = false;
        for (int i = 0; i < 41; i++) {
            response = new MockHttpServletResponse();
            filter.doFilter(new MockHttpServletRequest("POST", "/api/shorten"), response, new MockFilterChain());
            blocked |= response.getStatus() == 429;
        }

        assertEquals(true, blocked);
    }
}
