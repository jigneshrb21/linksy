package com.jignesh.linksy.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.ErrorResponse;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.dao.DataIntegrityViolationException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger logger = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ShortCodeNotFoundException.class)
    public ResponseEntity<Object> handleShortCodeNotFound(ShortCodeNotFoundException ex, HttpServletRequest request) {
        return missing(request, HttpStatus.NOT_FOUND, ex.getMessage(), "Link not found", "Check the address, or ask the sender for a new link.");
    }

    @ExceptionHandler(AliasAlreadyExistsException.class)
    public ResponseEntity<Map<String, String>> handleAliasAlreadyExists(AliasAlreadyExistsException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(LinkExpiredException.class)
    public ResponseEntity<Object> handleLinkExpired(LinkExpiredException ex, HttpServletRequest request) {
        return missing(request, HttpStatus.GONE, ex.getMessage(), "This link has expired", "Ask the sender for a new link.");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidationException(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(fieldError -> fieldError.getDefaultMessage())
                .orElse("Validation failed");
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("error", message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleUnreadable(HttpMessageNotReadableException ex) {
        return ResponseEntity.badRequest().body(Map.of("error", "The request could not be read."));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleConflict(DataIntegrityViolationException ex) {
        logger.warn("Conflicting write", ex);
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "That alias was just taken. Try again."));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleGenericException(Exception ex) {
        if (ex instanceof ErrorResponse known) {
            return ResponseEntity.status(known.getStatusCode())
                    .body(Map.of("error", String.valueOf(known.getBody().getDetail())));
        }
        logger.error("Unexpected error occurred", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "An unexpected error occurred. Please try again later."));
    }

    // People opening a short link get a page; API clients keep getting JSON.
    private ResponseEntity<Object> missing(HttpServletRequest request, HttpStatus status, String error,
                                           String title, String text) {
        String accept = request.getHeader("Accept");
        if (accept == null || !accept.contains("text/html") || request.getRequestURI().startsWith("/api/")) {
            return ResponseEntity.status(status).body(Map.of("error", error));
        }
        String page = """
                <!doctype html><html lang="en"><meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1"><title>%s - Linksy</title>
                <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1433;color:#fff;font-family:system-ui,sans-serif;text-align:center">
                <main style="padding:24px"><h1>%s</h1><p style="color:#c3cdee">%s</p>
                <a href="/" style="color:#4ade9f;font-weight:700">Go to Linksy</a></main></body></html>
                """.formatted(title, title, text);
        return ResponseEntity.status(status).header("Content-Type", "text/html;charset=UTF-8").body(page);
    }
}
