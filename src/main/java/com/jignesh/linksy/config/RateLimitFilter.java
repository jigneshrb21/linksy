package com.jignesh.linksy.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;

/** Limits how many links can be created per minute. Counts are kept in Redis. */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int PER_CLIENT = 20;
    // The client address comes from a header that can be faked, so also cap the total.
    private static final int TOTAL = 200;

    private final StringRedisTemplate redis;

    public RateLimitFilter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    private boolean allow(String client) {
        String prefix = "rate:" + System.currentTimeMillis() / 60_000 + ":";
        try {
            return within(prefix + "ip:" + client, PER_CLIENT) && within(prefix + "total", TOTAL);
        } catch (DataAccessException e) {
            return true; // allow requests while Redis is down
        }
    }

    private boolean within(String key, int limit) {
        Long count = redis.opsForValue().increment(key);
        if (count != null && count == 1) {
            redis.expire(key, Duration.ofMinutes(2));
        }
        return count == null || count <= limit;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !("POST".equals(request.getMethod()) && request.getRequestURI().equals("/api/shorten"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String forwarded = request.getHeader("X-Forwarded-For");
        String client = forwarded == null ? request.getRemoteAddr() : forwarded.split(",")[0].trim();
        if (!allow(client)) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Too many links created. Wait a minute and try again.\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}