package com.jignesh.linksy.service;

import com.jignesh.linksy.exception.ShortCodeNotFoundException;
import com.jignesh.linksy.model.UrlMapping;
import com.jignesh.linksy.repository.UrlMappingRepository;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class LinksyServiceTest {

    private final UrlMappingRepository repository = mock(UrlMappingRepository.class);
    private final LinkCache cache = mock(LinkCache.class);
    private final LinksyService service = new LinksyService(repository, cache);

    @Test
    void onlyTheOwnerCanDelete() {
        UrlMapping mapping = new UrlMapping();
        mapping.setOwnerId("alice");
        when(repository.findByShortCode("abc")).thenReturn(Optional.of(mapping));

        assertThrows(ShortCodeNotFoundException.class, () -> service.deleteUrl("abc", "bob"));
        verify(repository, never()).delete(any());

        service.deleteUrl("abc", "alice");
        verify(repository).delete(mapping);
        verify(cache).evict("abc");
    }

    @Test
    void generatedCodeIsSevenBase62Characters() {
        String code = service.shortenUrl("https://example.com", null, null);

        assertTrue(code.matches("[0-9a-zA-Z]{7}"));
    }
}