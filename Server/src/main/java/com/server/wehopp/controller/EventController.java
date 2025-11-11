package com.server.wehopp.controller;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.server.wehopp.entity.Event;
import com.server.wehopp.service.EventService;

import io.swagger.v3.oas.annotations.Operation;

@RestController
@RequestMapping("/events")
@CrossOrigin(origins = "http://localhost:5173")
public class EventController {

    @Autowired
    private EventService eventService;

    private static final Logger logger = LoggerFactory.getLogger(EventController.class);

    @Operation(summary = "Create event", description = "Create a new event")
    @PostMapping
    public ResponseEntity<Event> create(@RequestBody Event e) {
        logger.info("Create event request name={} organizerId={}", e.getEventName(), e.getOrganizerId());
        return ResponseEntity.ok(eventService.create(e));
    }

    @Operation(summary = "Update event", description = "Update an existing event by ID")
    @PutMapping("/{id}")
    public ResponseEntity<Event> update(@PathVariable Long id, @RequestBody Event e) {
        logger.info("Update event id={}", id);
        return ResponseEntity.ok(eventService.update(id, e));
    }

    @Operation(summary = "Patch event", description = "Partially update an event by ID")
    @PatchMapping("/{id}")
    public ResponseEntity<Event> patch(@PathVariable Long id, @RequestBody Event e) {
        logger.info("Patch event id={}", id);
        return ResponseEntity.ok(eventService.partialUpdate(id, e));
    }

    @Operation(summary = "Get All events", description = "Get all events")
    @GetMapping
    public ResponseEntity<List<Event>> all(
        @RequestParam(required = false) String organizerId,
        @RequestParam(required = false, name = "id") List<String> ids
    ) {
        logger.debug("List events organizerId={} ids={} ", organizerId, ids);
        if (ids != null && !ids.isEmpty()) {
            List<Long> numericIds = ids.stream().map(s -> {
                try { return Long.parseLong(s); } catch (Exception ex) { return null; }
            }).filter(Objects::nonNull).collect(Collectors.toList());
            if (numericIds.isEmpty()) {
                return ResponseEntity.ok(List.of());
            }
            return ResponseEntity.ok(eventService.getByIds(numericIds));
        }
        if (organizerId != null) {
            return ResponseEntity.ok(eventService.getByOrganizer(organizerId));
        }
        return ResponseEntity.ok(eventService.getAll());
    }

    @Operation(summary = "Get event by Id", description = "Get event details by ID")
    @GetMapping("/{id}")
    public ResponseEntity<Event> byId(@PathVariable Long id) {
        logger.info("Get event id={}", id);
        return eventService.getById(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @Operation(summary = "Delete event", description = "Delete an event by ID")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        logger.info("Delete event id={}", id);
        eventService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cancel event", description = "Cancel an event by ID")
    @PostMapping("/{id}/cancel")
    public ResponseEntity<Event> cancel(@PathVariable Long id) {
        logger.warn("Cancel event id={}", id);
        return ResponseEntity.ok(eventService.cancel(id));
    }
}
