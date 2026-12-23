package com.jignesh.linksy.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/** Asks Supabase who owns an access token. */
@Component
public class SupabaseAuth {

    @Value("${SUPABASE_URL:}")
    private String url;

    @Value("${SUPABASE_PUBLISHABLE_KEY:}")
    private String key;

    public Map<String, String> publicConfig() {
        return Map.of("supabaseUrl", url, "supabaseKey", key);
    }

    public String userId(String authorization) {
        if (authorization != null && authorization.startsWith("Bearer ") && !url.isBlank()) {
            try {
                Map<?, ?> user = RestClient.create().get()
                        .uri(url + "/auth/v1/user")
                        .header("apikey", key)
                        .header("Authorization", authorization)
                        .retrieve()
                        .body(Map.class);
                if (user != null && user.get("id") instanceof String id) {
                    return id;
                }
            } catch (RestClientResponseException e) {
                if (e.getStatusCode().is5xxServerError()) {
                    throw e;
                }
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in again.");
    }
}
