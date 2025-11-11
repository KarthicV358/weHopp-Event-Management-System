package com.server.wehopp.service;

import com.server.wehopp.entity.Event;
import com.server.wehopp.entity.Ticket;
import com.server.wehopp.entity.User;
import com.server.wehopp.repository.EventRepository;
import com.server.wehopp.repository.TicketRepository;
import com.server.wehopp.repository.UserRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityNotFoundException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class TicketService {

    @Autowired private TicketRepository ticketRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private EventRepository eventRepository;
    @Autowired private NotificationService notificationService;

    private static final Logger logger = LoggerFactory.getLogger(TicketService.class);

    @Transactional
    public List<Ticket> createTicket(Long userId, Long eventId, Integer quantity) {
        int numToBook = (quantity == null || quantity < 1) ? 1 : quantity;
        logger.debug("CreateTicket start userId={} eventId={}", userId, eventId);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new EntityNotFoundException("User not found"));
        Event event = eventRepository.findById(eventId)
            .orElseThrow(() -> new EntityNotFoundException("Event not found"));
        if(event.getStatus() != null && "CANCELLED".equals(event.getStatus())) {
            logger.warn("Attempt to book cancelled event eventId={}", eventId);
            throw new IllegalStateException("Cannot book ticket for a cancelled event.");
        }

        int capacity = event.getCapacityValue();
        Integer sold = event.getTicketsSold() == null ? 0 : event.getTicketsSold();
        if (capacity > 0) {
            int remaining = Math.max(0, capacity - sold);
            if (remaining <= 0) {
                logger.warn("Attempt to book sold-out event eventId={}", eventId);
                throw new IllegalStateException("This event is sold out.");
            }
            if (numToBook > remaining) {
                logger.warn("Attempt to overbook event eventId={} requested={} remaining={}", eventId, numToBook, remaining);
                throw new IllegalArgumentException("Only " + remaining + " ticket(s) left for this event.");
            }
        }

        List<Ticket> ticketsToSave = new ArrayList<>();
        Instant bookingTime = Instant.now();

        for (int i = 0; i < numToBook; i++) {
            Ticket ticket = new Ticket();
            ticket.setUser(user);
            ticket.setEvent(event);
            ticket.setBookingDate(bookingTime);
            ticket.setStatus("Confirmed");
            ticketsToSave.add(ticket);
        }

        List<Ticket> savedTickets = ticketRepository.saveAll(ticketsToSave);
        
        event.setTicketsSold(sold + numToBook);
        eventRepository.save(event);

        logger.info("{} tickets created for userId={} eventId={}", savedTickets.size(), userId, eventId);
        return savedTickets;
    }
    
    @Transactional
    public Ticket cancelTicket(Long ticketId, Long userId) {
        logger.debug("CancelTicket start ticketId={} userId={}", ticketId, userId);
        Ticket ticket = ticketRepository.findById(ticketId).orElseThrow(() -> new EntityNotFoundException("Ticket not found"));

        // Ensure the user owns this ticket
        if (!ticket.getUser().getId().equals(userId)) {
            logger.warn("Unauthorized cancel attempt ticketId={} requestedBy={}", ticketId, userId);
            throw new SecurityException("User is not authorized to cancel this ticket.");
        }
        
        // Do nothing if already cancelled
        if ("Cancelled".equals(ticket.getStatus())) {
             logger.info("Ticket already cancelled ticketId={}", ticketId);
            return ticket;
        }

        ticket.setStatus("Cancelled");

        Event event = ticket.getEvent();
        event.setTicketsSold(Math.max(0, event.getTicketsSold() - 1));
        eventRepository.save(event);

        Ticket saved = ticketRepository.save(ticket);
        logger.info("Ticket cancelled id={} userId={} eventId={}", saved.getId(), userId, ticket.getEvent().getId());

        // Notify user about cancellation
        try {
            notificationService.ticketCancelled(String.valueOf(ticket.getUser().getId()), String.valueOf(event.getId()), event.getEventName());
        } catch (Exception ex) {
            logger.warn("Failed to emit ticket-cancelled notification ticketId={} userId={} reason={}", saved.getId(), userId, ex.getMessage());
        }

        return saved;
    }

    public List<Ticket> getTicketsByUserId(Long userId) {
        return ticketRepository.findByUserId(userId);
    }
    
    public List<Ticket> getTicketsByUserAndEventAndStatus(Long userId, Long eventId, String status) {
        return ticketRepository.findByUserIdAndEventIdAndStatus(userId, eventId, status);
    }

    public List<String> findUserIdsByEventId(Long eventId) {
        return ticketRepository.findByEventId(eventId)
                .stream()
                .map(ticket -> ticket.getUser().getId()) 
                .distinct() 
                .map(String::valueOf)
                .collect(Collectors.toList());
    }
}