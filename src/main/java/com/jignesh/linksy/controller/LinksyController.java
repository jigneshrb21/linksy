package com.jignesh.linksy.controller;

import com.jignesh.linksy.dto.ShortenRequest;
import com.jignesh.linksy.service.LinksyService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@RestController
public class LinksyController {

    @Value("${app.base-url}")
    private String baseUrl;

    @Value("${app.admin-api-key:}")
    private String adminApiKey;

    private final LinksyService linksyService;

    public LinksyController(LinksyService linksyService) {
        this.linksyService = linksyService;
    }

    @PostMapping("/api/shorten")
    public ResponseEntity<Map<String, String>> shortenUrl(@Valid @RequestBody ShortenRequest request) {
        String shortCode = linksyService.shortenUrl(request.getOriginalUrl(), request.getCustomAlias(), request.getExpiryDate());
        String shortUrl = baseUrl + "/" + shortCode;
        return ResponseEntity.ok(Map.of("shortUrl", shortUrl));
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> health() {
        linksyService.checkDatabaseConnection();
        return ResponseEntity.ok(Map.of("status", "UP"));
    }

    @GetMapping("/api/urls")
    public ResponseEntity<?> getAllUrls(
            @RequestHeader(value = "X-Admin-Key", required = false) String suppliedKey) {
        if (adminApiKey == null || adminApiKey.isBlank()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Dashboard access is not configured on this server."));
        }

        if (suppliedKey == null || !MessageDigest.isEqual(
                adminApiKey.getBytes(StandardCharsets.UTF_8),
                suppliedKey.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid workspace access key."));
        }

        return ResponseEntity.ok(linksyService.getAllUrls());
    }

    @GetMapping("/{shortCode}")
    public ResponseEntity<Void> redirect(@PathVariable String shortCode) {
        String originalUrl = linksyService.getOriginalUrl(shortCode);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(originalUrl))
                .build();
    }
}

