package com.jignesh.linksy.dto;

import jakarta.validation.constraints.Future;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class ShortenRequest {

    @NotBlank(message = "originalUrl must not be blank")
    @Pattern(regexp = "^(https?://.+)?$", message = "URL must start with http:// or https://")
    @Size(max = 2048, message = "URL must be 2048 characters or fewer")
    private String originalUrl;

    // Reserved words are paths that Nginx handles itself.
    @Pattern(regexp = "^(?!(?i:api|health|assets)$)[a-zA-Z0-9_-]{0,32}$",
            message = "Alias must be up to 32 letters, numbers, - or _, and not api, health or assets")
    private String customAlias;

    @Future(message = "Expiry must be in the future")
    private LocalDateTime expiryDate;

    public String getOriginalUrl() {
        return originalUrl;
    }

    public void setOriginalUrl(String originalUrl) {
        this.originalUrl = originalUrl;
    }

    public String getCustomAlias() {
        return customAlias;
    }

    public void setCustomAlias(String customAlias) {
        this.customAlias = customAlias;
    }

    public LocalDateTime getExpiryDate() {
        return expiryDate;
    }

    public void setExpiryDate(LocalDateTime expiryDate) {
        this.expiryDate = expiryDate;
    }
}