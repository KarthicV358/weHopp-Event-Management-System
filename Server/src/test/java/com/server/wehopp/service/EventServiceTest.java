package com.server.wehopp.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.server.wehopp.entity.Event;
import com.server.wehopp.repository.EventRepository;


@ExtendWith(MockitoExtension.class)
public class EventServiceTest {
    @Mock
    private EventRepository eventRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private TicketService ticketService;

    @Captor
    private ArgumentCaptor<Event> eventArgumentCaptor;

    @InjectMocks
    private EventService eventService;

    private Event existingEvent;
    private Event incomingEvent;

    @BeforeEach
    void setUp() {
        existingEvent = new Event();
        existingEvent.setId(1L);
        existingEvent.setEventName("Existing Event");
        existingEvent.setStartDate("2025-11-20");
        existingEvent.setStartTime("10:00");
        existingEvent.setEndDate("2025-11-20");
        existingEvent.setEndTime("12:00");
        existingEvent.setDescription("An old event");
        existingEvent.setTicketPrice(100);
        existingEvent.setCapacityValue(50);
        existingEvent.setTicketsSold(20);
        existingEvent.setOrganizerId("ORG123");
        existingEvent.setCreatedAt(Instant.now().minusSeconds(3600));
        existingEvent.setUpdatedAt(Instant.now().minusSeconds(1800));
        existingEvent.setStatus("ACTIVE"); 

        incomingEvent = new Event();
        incomingEvent.setEventName("Updated Event Name");
        incomingEvent.setStartDate("2025-12-01");
        incomingEvent.setStartTime("14:00");
        incomingEvent.setEndDate("2025-12-01");
        incomingEvent.setEndTime("16:00");
        incomingEvent.setDescription("New description");
        incomingEvent.setLocation("New Location");
        incomingEvent.setCategory("CONFERENCE");
        incomingEvent.setLocationType("VENUE");
        incomingEvent.setTicketPrice(150);
        incomingEvent.setCapacityValue(100);
        incomingEvent.setOrganizerId("ORG123");
        incomingEvent.setOrganizer("New Organizer");
        incomingEvent.setImageData("newimagedata");
        incomingEvent.setTicketsSold(0); 
    }


    @Nested
    class CreateEventTests {
        @Test
        void create_Success() {

            Event eventToCreate = new Event(); 
            eventToCreate.setEventName("New Event");

            when(eventRepository.save(any(Event.class))).thenAnswer(invocation -> {
                Event saved = invocation.getArgument(0);
                saved.setId(10L);  
                return saved;
            });

            Event created = eventService.create(eventToCreate);

            assertNotNull(created);
            assertEquals(10L, created.getId());
            verify(eventRepository).save(eventArgumentCaptor.capture());
            assertEquals("New Event", eventArgumentCaptor.getValue().getEventName());
        }
    }

    @Nested
    class UpdateEventTests {
        @Test
        void updateEvent_success()
        {
            List<String> userIds = List.of("user1", "user2");
            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(ticketService.findUserIdsByEventId(existingEvent.getId())).thenReturn(userIds);
            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event updated = eventService.update(existingEvent.getId(), incomingEvent);

            assertNotNull(updated);
            assertEquals(incomingEvent.getEventName(), updated.getEventName());
            verify(notificationService, times(userIds.size())).eventUpdated(anyString(), eq(String.valueOf(existingEvent.getId())), eq(incomingEvent.getEventName()));
        }

        @Test
        void updateEvent_NotFound_ThrowsException()
        {
            Long nonExistentId = 99L;
            when(eventRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            RuntimeException exception = assertThrows(RuntimeException.class, () -> {
                eventService.update(nonExistentId, incomingEvent);
            });

            assertEquals("Event not found", exception.getMessage());
            verify(eventRepository).findById(nonExistentId);
        }
    }

    @Nested
    class PartialUpdateTests
    {
        @Test
        void partialUpdate_MeaningfulChange_Success()
        {
            Event partialIncoming = new Event();
            partialIncoming.setEventName("Partially Updated Name"); 
            partialIncoming.setTicketPrice(200); 
            partialIncoming.setCapacityValue(75); 

            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(ticketService.findUserIdsByEventId(existingEvent.getId())).thenReturn(List.of("user1"));
            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event updated = eventService.partialUpdate(existingEvent.getId(), partialIncoming);

            assertEquals("Partially Updated Name", updated.getEventName());
            verify(notificationService).eventUpdated(eq("user1"), eq(String.valueOf(existingEvent.getId())), eq("Partially Updated Name"));
        }
    }

    @Nested
    class GetByIdTests
    {
        @Test
        void getById_Found()
        {
            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            
            Optional<Event> result = eventService.getById(existingEvent.getId());

            assertTrue(result.isPresent());
            assertEquals(existingEvent, result.get());
        }
    }

    @Nested
    class GetByOrganizerTests {
        @Test
        void getByOrganizer_Success() {
            // Arrange
            String organizerId = "ORG123";
            List<Event> orgEvents = List.of(existingEvent); 
            when(eventRepository.findByOrganizerId(organizerId)).thenReturn(orgEvents);

            List<Event> result = eventService.getByOrganizer(organizerId);

            assertEquals(orgEvents, result);
        }
    }

    @Nested
    class GetByIdsTests {
        @Test
        void getByIds_Success() {

            Set<Long> ids = Set.of(1L, 2L);
            List<Event> events = List.of(existingEvent); 
            when(eventRepository.findAllById(ids)).thenReturn(events);

            List<Event> result = eventService.getByIds(ids);

            assertEquals(events, result);
        }
    }

    @Nested
    class DeleteTests {
        @Test
        void delete_CallsRepository() {

            Long idToDelete = 1L;
            Event deletable = new Event();
            deletable.setId(idToDelete);
            deletable.setTicketsSold(0);
            when(eventRepository.findById(idToDelete)).thenReturn(Optional.of(deletable));
            eventService.delete(idToDelete);
            verify(eventRepository).delete(deletable);
        }
    }

    @Nested
    class CancelTests {
        @Test
        void cancel_Success() {

            List<String> userIds = List.of("user1", "user2");
            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(ticketService.findUserIdsByEventId(existingEvent.getId())).thenReturn(userIds);

            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event cancelledEvent = eventService.cancel(existingEvent.getId());

            assertNotNull(cancelledEvent);
            assertEquals("CANCELLED", cancelledEvent.getStatus());

            verify(notificationService, times(userIds.size())).eventCancelled(anyString(), eq(String.valueOf(existingEvent.getId())), eq(existingEvent.getEventName()));
        }

        @Test
        void cancel_NotFound_ThrowsException() {

            Long nonExistentId = 99L;
            when(eventRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            RuntimeException exception = assertThrows(RuntimeException.class, () -> {
                eventService.cancel(nonExistentId);
            });
            assertEquals("Event not found", exception.getMessage());
        }
    }
}
