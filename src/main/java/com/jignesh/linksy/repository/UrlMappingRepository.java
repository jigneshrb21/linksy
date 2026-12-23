package com.jignesh.linksy.repository;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.jignesh.linksy.model.UrlMapping;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UrlMappingRepository extends JpaRepository<UrlMapping, Long> {

    Optional<UrlMapping> findByShortCode(String shortCode);

    List<UrlMapping> findByOriginalUrl(String originalUrl);

    List<UrlMapping> findTop200ByOwnerIdOrderByCreatedAtDesc(String ownerId);

    @Modifying
    @Transactional
    @Query("update UrlMapping m set m.clickCount = m.clickCount + 1 where m.id = :id")
    void addClick(@Param("id") Long id);
}