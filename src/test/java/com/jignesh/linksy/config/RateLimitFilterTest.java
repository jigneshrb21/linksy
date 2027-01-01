package com.jignesh.linksy.config;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RateLimitFilterTest {

    @Test
    @SuppressWarnings("unchecked")
    void blocksTheTwentyFirstRequestInAMinute() throws Exception {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);

        // A simple in-memory stand-in for Redis INCR
        Map<String, Long> counts = new HashMap<>();
        when(ops.increment(anyString()))
                .thenAnswer(call -> counts.merge(call.getArgument(0), 1L, Long::sum));

        RateLimitFilter filter = new RateLimitFilter(redis);

        // 41 requests: even if the minute changes once, one window receives at least 21.
        boolean blocked = false;
        for (int i = 0; i < 41; i++) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(new MockHttpServletRequest("POST", "/api/shorten"), response, new MockFilterChain());
            blocked |= response.getStatus() == 429;
        }

        assertTrue(blocked);
    }
}