package com.jignesh.linksy.controller;

import com.jignesh.linksy.config.SupabaseAuth;
import org.springframework.beans.factory.annotation.Autowired;

import com.jignesh.linksy.dto.ShortenRequest;
import com.jignesh.linksy.service.LinksyService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.Map;

@RestController
public class LinksyController {

    @Value("${app.base-url}")
    private String baseUrl;

    private final LinksyService linksyService;

    @Autowired
    private SupabaseAuth auth;

    public LinksyController(LinksyService linksyService) {
        this.linksyService = linksyService;
    }

    @PostMapping("/api/shorten")
    public ResponseEntity<Map<String, String>> shortenUrl(@Valid @RequestBody ShortenRequest request,
                                                          @RequestHeader(value = "Authorization", required = false) String authorization) {
        // An address the redirect cannot parse would fail later, so reject it now.
        try {
            URI.create(request.getOriginalUrl());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "That URL contains invalid characters."));
        }

        // Refuse to shorten one of this app's own links again.
        String ownHost = baseUrl.replaceFirst("(?i)^https?://", "").replaceAll("/+$", "").toLowerCase();
        String target = request.getOriginalUrl().replaceFirst("(?i)^https?://", "").toLowerCase();
        if (target.equals(ownHost) || target.startsWith(ownHost + "/")) {
            return ResponseEntity.badRequest().body(Map.of("error", "This is already a Linksy link."));
        }

        String ownerId = authorization == null ? null : auth.userId(authorization);
        String shortCode = ownerId == null
                ? linksyService.shortenUrl(request.getOriginalUrl(), request.getCustomAlias(), request.getExpiryDate())
                : linksyService.shortenUrl(request.getOriginalUrl(), request.getCustomAlias(), request.getExpiryDate(), ownerId);
        String shortUrl = baseUrl + "/" + shortCode;
        return ResponseEntity.ok(Map.of("shortUrl", shortUrl));
    }

    @GetMapping("/api/config")
    public Map<String, String> config() {
        return auth.publicConfig();
    }

    @DeleteMapping("/api/urls/{shortCode}")
    public ResponseEntity<Void> deleteUrl(@PathVariable String shortCode,
                                          @RequestHeader(value = "Authorization", required = false) String authorization) {
        linksyService.deleteUrl(shortCode, auth.userId(authorization));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> health() {
        linksyService.checkDatabaseConnection();
        return ResponseEntity.ok(Map.of("status", "UP"));
    }

    @GetMapping("/api/urls")
    public ResponseEntity<?> getAllUrls(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ResponseEntity.ok(linksyService.getUrls(auth.userId(authorization)));
    }

    @GetMapping("/{shortCode}")
    public ResponseEntity<Void> redirect(@PathVariable String shortCode) {
        String originalUrl = linksyService.getOriginalUrl(shortCode);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(originalUrl))
                .build();
    }
}