package com.server.wehopp.service;

import java.time.Instant;
import java.util.List;
import java.util.NoSuchElementException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.server.wehopp.entity.Notification;
import com.server.wehopp.repository.NotificationRepository;

@Service
public class NotificationService {

    @Autowired
    private NotificationRepository notificationRepository;

    private static final Logger logger = LoggerFactory.getLogger(NotificationService.class);

    public List<Notification> getForUser(String userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<Notification> getUnreadForUser(String userId) {
        return notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId);
    }

    public long getUnreadCount(String userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    public Notification create(String userId, String type, String title, String message, String link, String eventId) {
 
        if (link != null && notificationRepository.existsByUserIdAndTypeAndLink(userId, type, link)) {
            return notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId)
                .stream()
                .filter(n -> type.equals(n.getType()) && link.equals(n.getLink()))
                .findFirst()
                .orElseGet(() -> {
                    Notification n = new Notification();
                    n.setUserId(userId);
                    n.setType(type);
                    n.setTitle(title);
                    n.setMessage(message);
                    n.setLink(link);
                    n.setRead(false);
                    n.setCreatedAt(Instant.now());
                    n.setEventId(eventId);
                    Notification saved = notificationRepository.save(n);
                    logger.info("Notification created id={} userId={} type={}", saved.getId(), userId, type);
                    return saved;
                });
        }
        Notification n = new Notification();
        n.setUserId(userId);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setLink(link);
        n.setRead(false);
        n.setCreatedAt(Instant.now());
        n.setEventId(eventId);
        Notification saved = notificationRepository.save(n);
        logger.info("Notification created id={} userId={} type={}", saved.getId(), userId, type);
        return saved;
    }

    @Transactional
    public void markAllRead(String userId) {
        List<Notification> list = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        for (Notification n : list) {
            if (Boolean.FALSE.equals(n.getRead())) {
                n.setRead(true);
            }
        }
        notificationRepository.saveAll(list);
        logger.info("Marked all notifications read userId={} count={}", userId, list.size());
    }

    public Notification markRead(Long id) {
        return notificationRepository.findById(id).map(n -> {
            n.setRead(true);
            logger.info("Notification marked read id={}", id);
            return notificationRepository.save(n);
            
        }).orElseThrow(() -> new NoSuchElementException("Notification not found"));
    }

    public void delete(Long id) {
        if (!notificationRepository.existsById(id)) {
            throw new NoSuchElementException("Notification not found");
        }
        logger.info("Notification deleted id={}", id);
        notificationRepository.deleteById(id);
    }

    public boolean exists(String userId, String type, String link) {
        return notificationRepository.existsByUserIdAndTypeAndLink(userId, type, link);
    }

    // User-oriented helpers
    public Notification bookingConfirmed(String userId, String eventId, String eventName) {
        return create(userId, "BOOKING_CONFIRMED", eventName, "Your booking is confirmed. See details.", "/event/" + eventId, eventId);
    }

    public Notification eventUpdated(String userId, String eventId, String eventName) {
        return create(userId, "EVENT_UPDATED", eventName, "Event details were updated. Please check the latest information.", "/event/" + eventId, eventId);
    }

    public Notification eventCancelled(String userId, String eventId, String eventName) {
        return create(userId, "EVENT_CANCELLED", eventName, "This event has been cancelled. If you paid for this event, we will refund your money within 3-5 business days.", "/event/" + eventId, eventId);
    }

    public Notification ticketCancelled(String userId, String eventId, String eventName) {
        return create(userId, "TICKET_CANCELLED", eventName, "Your ticket has been cancelled. If you paid for this event, we will refund your money within 3-5 business days.", "/event/" + eventId, eventId);
    }

    public Notification startingSoon24h(String userId, String eventId, String eventName) {
        return create(userId, "REMINDER_T24H", eventName, "Event starts in 24 hours.", "/event/" + eventId, eventId);
    }

    public Notification startingSoon1h(String userId, String eventId, String eventName) {
        return create(userId, "REMINDER_T1H", eventName, "Event starts in 1 hour.", "/event/" + eventId, eventId);
    }

    public Notification startingSoon(String userId, String eventId, String eventName) {
        return create(userId, "REMINDER_STARTING_SOON", eventName, "Starting soon. Don’t miss it!", "/event/" + eventId, eventId);
    }

    public Notification feedbackReminder(String userId, String eventId, String eventName) {
        return create(userId, "FEEDBACK_REMINDER", eventName, "You attended this event. Please leave a review!", "/profile", eventId);
    }

    // Organizer-oriented helpers
    public Notification orgStartingSoon(String organizerId, String eventId, String eventName) {
        return create(organizerId, "ORG_REMINDER_T24H", eventName, "Your event starts in 24 hours.", "/organizer/event/" + eventId + "/analytics", eventId);
    }

    public Notification orgStartingIn1h(String organizerId, String eventId, String eventName) {
        return create(organizerId, "ORG_REMINDER_T1H", eventName, "Your event starts in 1 hour.", "/organizer/event/" + eventId + "/analytics", eventId);
    }

    public Notification orgFeedbackReceived(String organizerId, String eventId, String eventName) {
        return create(organizerId, "ORG_FEEDBACK_RECEIVED", eventName, "New feedback received for your event.", "/organizer/event/" + eventId + "/analytics", eventId);
    }
    public boolean existsForEvent(String userId, String type, String eventId) {
        return notificationRepository.existsByUserIdAndTypeAndEventId(userId, type, eventId);
    }
}
