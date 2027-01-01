package com.jignesh.linksy.service;

import com.jignesh.linksy.dto.UrlResponse;
import com.jignesh.linksy.exception.AliasAlreadyExistsException;
import com.jignesh.linksy.exception.LinkExpiredException;
import com.jignesh.linksy.exception.ShortCodeNotFoundException;
import com.jignesh.linksy.model.UrlMapping;
import com.jignesh.linksy.repository.UrlMappingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class LinksyService {

    private static final String ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    private final SecureRandom random = new SecureRandom();
    private final UrlMappingRepository urlMappingRepository;
    private final LinkCache linkCache;

    public LinksyService(UrlMappingRepository urlMappingRepository, LinkCache linkCache) {
        this.urlMappingRepository = urlMappingRepository;
        this.linkCache = linkCache;
    }

    @Transactional
    public String shortenUrl(String originalUrl, String customAlias, LocalDateTime expiryDate) {
        return shortenUrl(originalUrl, customAlias, expiryDate, null);
    }

    @Transactional
    public String shortenUrl(String originalUrl, String customAlias, LocalDateTime expiryDate, String ownerId) {
        // Without a custom alias, reuse the link already made for this URL and expiry date.
        if (customAlias == null || customAlias.isBlank()) {
            for (UrlMapping existing : urlMappingRepository.findByOriginalUrl(originalUrl)) {
                boolean expired = existing.getExpiryDate() != null
                        && existing.getExpiryDate().isBefore(LocalDateTime.now());
                if (existing.getShortCode() != null && !expired
                        && Objects.equals(existing.getOwnerId(), ownerId)
                        && Objects.equals(existing.getExpiryDate(), expiryDate)) {
                    return existing.getShortCode();
                }
            }
        }

        UrlMapping mapping = new UrlMapping();
        mapping.setOriginalUrl(originalUrl);
        mapping.setCreatedAt(LocalDateTime.now());
        mapping.setClickCount(0L);
        mapping.setExpiryDate(expiryDate);
        mapping.setOwnerId(ownerId);

        if (customAlias != null && !customAlias.isBlank()) {
            if (urlMappingRepository.findByShortCode(customAlias).isPresent()) {
                throw new AliasAlreadyExistsException(customAlias);
            }
            mapping.setShortCode(customAlias);
            urlMappingRepository.save(mapping);
            return customAlias;
        }

        String code = randomCode();
        while (urlMappingRepository.findByShortCode(code).isPresent()) {
            code = randomCode();
        }
        mapping.setShortCode(code);
        urlMappingRepository.save(mapping);

        return code;
    }

    // Random codes, so one link does not reveal the next.
    private String randomCode() {
        StringBuilder code = new StringBuilder(7);
        for (int i = 0; i < 7; i++) {
            code.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }

    public String getOriginalUrl(String shortCode) {
        String cached = linkCache.get(shortCode);
        if (cached != null) {
            String[] parts = cached.split(" ", 2);
            urlMappingRepository.addClick(Long.valueOf(parts[0]));
            return parts[1];
        }

        UrlMapping mapping = urlMappingRepository.findByShortCode(shortCode)
                .orElseThrow(() -> new ShortCodeNotFoundException(shortCode));

        if (mapping.getExpiryDate() != null && mapping.getExpiryDate().isBefore(LocalDateTime.now())) {
            throw new LinkExpiredException(shortCode);
        }

        urlMappingRepository.addClick(mapping.getId());
        linkCache.put(shortCode, mapping.getId(), mapping.getOriginalUrl(), mapping.getExpiryDate());

        return mapping.getOriginalUrl();
    }

    @Transactional
    public void deleteUrl(String shortCode, String ownerId) {
        // Someone else's link is reported as missing, so its existence is not revealed.
        UrlMapping mapping = urlMappingRepository.findByShortCode(shortCode)
                .filter(found -> ownerId.equals(found.getOwnerId()))
                .orElseThrow(() -> new ShortCodeNotFoundException(shortCode));
        urlMappingRepository.delete(mapping);
        linkCache.evict(shortCode);
    }

    public void checkDatabaseConnection() {
        urlMappingRepository.count();
    }

    public List<UrlResponse> getUrls(String ownerId) {
        return urlMappingRepository.findTop200ByOwnerIdOrderByCreatedAtDesc(ownerId).stream()
                .map(UrlResponse::fromEntity)
                .toList();
    }
}