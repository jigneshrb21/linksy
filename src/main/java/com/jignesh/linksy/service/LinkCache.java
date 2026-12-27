package com.jignesh.linksy.service;

import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;

@Component
public class LinkCache {

    private static final String PREFIX = "link:";

    private final StringRedisTemplate redis;

    public LinkCache(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public String get(String code) {
        try {
            return redis.opsForValue().get(PREFIX + code);
        } catch (DataAccessException e) {
            return null; // Redis is down, so use the database
        }
    }

    public void put(String code, Long id, String url, LocalDateTime expiry) {
        Duration ttl = Duration.ofHours(1);
        if (expiry != null) {
            Duration left = Duration.between(LocalDateTime.now(), expiry);
            if (left.compareTo(ttl) < 0) {
                ttl = left; // never outlive the link
            }
        }
        if (ttl.toMillis() <= 0) {
            return;
        }
        try {
            redis.opsForValue().set(PREFIX + code, id + " " + url, ttl);
        } catch (DataAccessException e) {
            // caching is optional
        }
    }

    public void evict(String code) {
        try {
            redis.delete(PREFIX + code);
        } catch (DataAccessException e) {
            // the entry expires within an hour anyway
        }
    }
}