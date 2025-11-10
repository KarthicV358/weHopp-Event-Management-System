package com.server.wehopp.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.server.wehopp.entity.Notification;
import com.server.wehopp.repository.NotificationRepository;

@ExtendWith(MockitoExtension.class)
public class NotificationServiceTest {

    @Mock 
    private NotificationRepository notificationRepository;

    @InjectMocks 
    private NotificationService notificationService;

    @Captor 
    private ArgumentCaptor<Notification> notificationCaptor;
    @Captor
    private ArgumentCaptor<List<Notification>> notificationListCaptor;

    private String sampleUserId = "user123";
    private String sampleEventId = "event456";
    private Notification sampleNotificationRead;
    private Notification sampleNotificationUnread;
    private Notification notificationToCreate;

    @BeforeEach
    void setUp() {
        sampleNotificationUnread = new Notification();
        sampleNotificationUnread.setId(1L);
        sampleNotificationUnread.setUserId(sampleUserId);
        sampleNotificationUnread.setType("REMINDER_T1H");
        sampleNotificationUnread.setTitle("Event Starting Soon");
        sampleNotificationUnread.setMessage("Starts in 1 hour");
        sampleNotificationUnread.setLink("/event/10");
        sampleNotificationUnread.setEventId("10");
        sampleNotificationUnread.setRead(false);
        sampleNotificationUnread.setCreatedAt(Instant.now().minusSeconds(60));

        sampleNotificationRead = new Notification();
        sampleNotificationRead.setId(2L);
        sampleNotificationRead.setUserId(sampleUserId);
        sampleNotificationRead.setType("FEEDBACK_REMINDER");
        sampleNotificationRead.setTitle("Feedback Request");
        sampleNotificationRead.setMessage("How was the event?");
        sampleNotificationRead.setLink("/profile");
        sampleNotificationRead.setEventId("11");
        sampleNotificationRead.setRead(true);
        sampleNotificationRead.setCreatedAt(Instant.now().minusSeconds(120));

        notificationToCreate = new Notification();
        notificationToCreate.setUserId(sampleUserId);
        notificationToCreate.setType("TEST_TYPE");
        notificationToCreate.setTitle("Test Title");
        notificationToCreate.setMessage("Test Message");
        notificationToCreate.setLink("/test/link");
        notificationToCreate.setEventId("testEvent");
    }
    
    @Nested
    @DisplayName("Get Notifications Tests")
    class GetNotificationsTests {
        @Test
        void getForUser_ReturnsAllOrdered() {
            List<Notification> notifications = List.of(sampleNotificationUnread, sampleNotificationRead);
            when(notificationRepository.findByUserIdOrderByCreatedAtDesc(sampleUserId)).thenReturn(notifications);
            List<Notification> result = notificationService.getForUser(sampleUserId);
            assertEquals(notifications, result);
            verify(notificationRepository).findByUserIdOrderByCreatedAtDesc(sampleUserId);
        }

        @Test
        void getUnreadCount_ReturnsCorrectCount() {
            long count = 1L;
            when(notificationRepository.countByUserIdAndReadFalse(sampleUserId)).thenReturn(count);
            long result = notificationService.getUnreadCount(sampleUserId);
            assertEquals(count, result);
            verify(notificationRepository).countByUserIdAndReadFalse(sampleUserId);
        }
    }

    @Nested
    @DisplayName("create Tests")
    class CreateTests {
        @Test
        void create_NewNotification_Success() {
            when(notificationRepository.existsByUserIdAndTypeAndLink(
                    notificationToCreate.getUserId(), notificationToCreate.getType(), notificationToCreate.getLink()))
                    .thenReturn(false); 
            when(notificationRepository.save(any(Notification.class))).thenAnswer(invocation -> {
                Notification saved = invocation.getArgument(0);
                saved.setId(3L);
                assertNotNull(saved.getCreatedAt());
                assertFalse(saved.getRead());
                return saved;
            });
            Notification created = notificationService.create(
                    notificationToCreate.getUserId(), notificationToCreate.getType(), notificationToCreate.getTitle(),
                    notificationToCreate.getMessage(), notificationToCreate.getLink(), notificationToCreate.getEventId());
            assertNotNull(created);
            assertEquals(3L, created.getId());
            verify(notificationRepository).existsByUserIdAndTypeAndLink(
                    notificationToCreate.getUserId(), notificationToCreate.getType(), notificationToCreate.getLink());
            verify(notificationRepository).save(notificationCaptor.capture());
            Notification captured = notificationCaptor.getValue();
            assertEquals(notificationToCreate.getEventId(), captured.getEventId());
        }

        @Test
        void create_ExistingUnread_ReturnsExisting() {
            String existingType = sampleNotificationUnread.getType();
            String existingLink = sampleNotificationUnread.getLink();
            when(notificationRepository.existsByUserIdAndTypeAndLink(sampleUserId, existingType, existingLink))
                    .thenReturn(true);
            when(notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(sampleUserId))
                    .thenReturn(List.of(sampleNotificationUnread));
            Notification result = notificationService.create(
                    sampleUserId, existingType, "New Title", "New Message", existingLink, "newEvent");
            assertNotNull(result);
            assertEquals(sampleNotificationUnread.getId(), result.getId());
            verify(notificationRepository).existsByUserIdAndTypeAndLink(sampleUserId, existingType, existingLink);
            verify(notificationRepository).findByUserIdAndReadFalseOrderByCreatedAtDesc(sampleUserId);
            verify(notificationRepository, never()).save(any(Notification.class)); 
        }

        @Test
        void create_ExistingIsRead_CreatesNew() {
            String existingType = sampleNotificationRead.getType(); 
            String existingLink = sampleNotificationRead.getLink();
            when(notificationRepository.existsByUserIdAndTypeAndLink(sampleUserId, existingType, existingLink))
                    .thenReturn(true);
            when(notificationRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(sampleUserId))
                    .thenReturn(Collections.emptyList());
            when(notificationRepository.save(any(Notification.class))).thenAnswer(invocation -> {
                Notification saved = invocation.getArgument(0);
                saved.setId(4L); 
                return saved;
            });
            Notification created = notificationService.create(
                sampleUserId, existingType, "New Title Read", "New Message Read", existingLink, "newEventRead");
            assertNotNull(created);
            assertEquals(4L, created.getId());
            verify(notificationRepository).existsByUserIdAndTypeAndLink(sampleUserId, existingType, existingLink);
            verify(notificationRepository).findByUserIdAndReadFalseOrderByCreatedAtDesc(sampleUserId);
            verify(notificationRepository).save(any(Notification.class)); 
        }
    }

    @Nested
    @DisplayName("markAllRead Tests")
    class MarkAllReadTests {
        @Test
        void markAllRead_Success() {
            List<Notification> notifications = new ArrayList<>(List.of(sampleNotificationUnread, sampleNotificationRead));
            when(notificationRepository.findByUserIdOrderByCreatedAtDesc(sampleUserId)).thenReturn(notifications);
            when(notificationRepository.saveAll(anyList())).thenReturn(notifications); 
            notificationService.markAllRead(sampleUserId);
            verify(notificationRepository).findByUserIdOrderByCreatedAtDesc(sampleUserId);
            verify(notificationRepository).saveAll(notificationListCaptor.capture());
            List<Notification> savedList = notificationListCaptor.getValue();
            assertTrue(savedList.get(0).getRead()); 
            assertTrue(savedList.get(1).getRead());  
        }
    }

    @Nested
    @DisplayName("markRead Tests")
    class MarkReadTests {
        @Test
        void markRead_Unread_Success() {
            when(notificationRepository.findById(sampleNotificationUnread.getId())).thenReturn(Optional.of(sampleNotificationUnread));
            when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));
            Notification result = notificationService.markRead(sampleNotificationUnread.getId());
            assertNotNull(result);
            assertTrue(result.getRead());
            verify(notificationRepository).findById(sampleNotificationUnread.getId());
            verify(notificationRepository).save(notificationCaptor.capture());
            assertTrue(notificationCaptor.getValue().getRead());
        }
        
        @Test
        void markRead_NotFound_ThrowsException() {
            Long nonExistentId = 99L;
            when(notificationRepository.findById(nonExistentId)).thenReturn(Optional.empty());
            NoSuchElementException exception = assertThrows(NoSuchElementException.class, () -> {
                notificationService.markRead(nonExistentId);
            });
            assertEquals("Notification not found", exception.getMessage());
            verify(notificationRepository).findById(nonExistentId);
            verify(notificationRepository, never()).save(any(Notification.class));
        }
    }

    @Nested
    @DisplayName("delete Tests")
    class DeleteTests {
        @Test
        void delete_Exists_Success() {
            Long idToDelete = sampleNotificationUnread.getId();
            when(notificationRepository.existsById(idToDelete)).thenReturn(true);
            doNothing().when(notificationRepository).deleteById(idToDelete); 
            notificationService.delete(idToDelete);
            verify(notificationRepository).existsById(idToDelete);
            verify(notificationRepository).deleteById(idToDelete);
        }
    }

    @Nested
    @DisplayName("existsForEvent Tests")
    class ExistsForEventTests {
        @Test
        void existsForEvent_Exists_ReturnsTrue() {
            when(notificationRepository.existsByUserIdAndTypeAndEventId(sampleUserId, "TYPE", sampleEventId)).thenReturn(true);
            boolean result = notificationService.existsForEvent(sampleUserId, "TYPE", sampleEventId);
            assertTrue(result);
            verify(notificationRepository).existsByUserIdAndTypeAndEventId(sampleUserId, "TYPE", sampleEventId);
        }
    }

    @Nested
    @DisplayName("Emitter Tests")
    class EmitterTests {
        @Test
        void feedbackReminder_CallsCreateCorrectly() {
            when(notificationRepository.existsByUserIdAndTypeAndLink(anyString(), anyString(), anyString())).thenReturn(false);
            when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> {
                Notification n = inv.getArgument(0);
                n.setId(5L);
                return n;
            });
            notificationService.feedbackReminder(sampleUserId, sampleEventId, "Event Name");
            verify(notificationRepository).save(notificationCaptor.capture());
            Notification captured = notificationCaptor.getValue();
            assertEquals(sampleUserId, captured.getUserId());
            assertEquals("FEEDBACK_REMINDER", captured.getType());
            assertEquals("Event Name", captured.getTitle());
            assertTrue(captured.getMessage().contains("Please leave a review"));
        }
    }
}
