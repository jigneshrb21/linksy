package com.jignesh.linksy.service;

import com.jignesh.linksy.dto.UrlResponse;
import com.jignesh.linksy.exception.AliasAlreadyExistsException;
import com.jignesh.linksy.exception.LinkExpiredException;
import com.jignesh.linksy.exception.ShortCodeNotFoundException;
import com.jignesh.linksy.model.UrlMapping;
import com.jignesh.linksy.repository.UrlMappingRepository;
import com.jignesh.linksy.util.Base62Encoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class LinksyService {

    private final UrlMappingRepository urlMappingRepository;

    public LinksyService(UrlMappingRepository urlMappingRepository) {
        this.urlMappingRepository = urlMappingRepository;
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

        UrlMapping saved = urlMappingRepository.save(mapping);
        String code = Base62Encoder.encode(saved.getId());
        // A custom alias may already use this generated code.
        while (urlMappingRepository.findByShortCode(code).isPresent()) {
            code = code + "-";
        }
        saved.setShortCode(code);
        urlMappingRepository.save(saved);

        return saved.getShortCode();
    }

    public String getOriginalUrl(String shortCode) {
        UrlMapping mapping = urlMappingRepository.findByShortCode(shortCode)
                .orElseThrow(() -> new ShortCodeNotFoundException(shortCode));

        if (mapping.getExpiryDate() != null && mapping.getExpiryDate().isBefore(LocalDateTime.now())) {
            throw new LinkExpiredException(shortCode);
        }

        urlMappingRepository.addClick(mapping.getId());

        return mapping.getOriginalUrl();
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