package com.jignesh.linksy.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Limits how many links can be created per minute. Counts are kept in memory. */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int PER_CLIENT = 20;
    // The client address comes from a header that can be faked, so also cap the total.
    private static final int TOTAL = 200;

    private final Map<String, Integer> counts = new HashMap<>();
    private long minute;
    private int total;

    private synchronized boolean allow(String client) {
        long now = System.currentTimeMillis() / 60_000;
        if (now != minute) {
            minute = now;
            total = 0;
            counts.clear();
        }
        if (total >= TOTAL || counts.getOrDefault(client, 0) >= PER_CLIENT) {
            return false;
        }
        total++;
        counts.merge(client, 1, Integer::sum);
        return true;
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
