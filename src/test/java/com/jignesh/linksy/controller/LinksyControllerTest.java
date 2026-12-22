package com.jignesh.linksy.controller;

import com.jignesh.linksy.exception.GlobalExceptionHandler;
import com.jignesh.linksy.service.LinksyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LinksyControllerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        LinksyService stubService = new LinksyService(null) {
            @Override
            public String shortenUrl(String originalUrl, String customAlias, LocalDateTime expiryDate) {
                return "abc123";
            }

            @Override
            public void checkDatabaseConnection() {
                // No database is needed for this controller unit test.
            }
        };
        LinksyController controller = new LinksyController(stubService);
        ReflectionTestUtils.setField(controller, "baseUrl", "http://localhost:8080");
        ReflectionTestUtils.setField(controller, "adminApiKey", "test-admin-key");

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void healthEndpointReturnsUp() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void urlsEndpointRejectsRequestsWithoutAdminKey() throws Exception {
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/urls"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Invalid workspace access key."));
    }

    @Test
    void shortenUrlRejectsUrlWithoutHttpScheme() throws Exception {
        mockMvc.perform(post("/api/shorten")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalUrl\":\"example.com\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("URL must start with http:// or https://"));
    }

    @Test
    void shortenUrlRejectsBlankOriginalUrl() throws Exception {
        mockMvc.perform(post("/api/shorten")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalUrl\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("originalUrl must not be blank"));
    }

    @Test
    void shortenUrlAcceptsValidHttpsUrl() throws Exception {
        mockMvc.perform(post("/api/shorten")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalUrl\":\"https://example.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shortUrl").value("http://localhost:8080/abc123"));
    }
}
