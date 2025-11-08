package com.server.wehopp.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;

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
import org.springframework.context.annotation.Description;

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
    @Description("Create Event Tests")
    public class CreateEventTests
    {
        @Test
        void create_Success() {

            Event eventToCreate = new Event(); 
            eventToCreate.setEventName("New Event");

            when(eventRepository.save(any(Event.class))).thenAnswer(invocation -> {
                Event saved = invocation.getArgument(0);
                saved.setId(10L);  
                assertNotNull(saved.getCreatedAt());
                assertNotNull(saved.getUpdatedAt());
                return saved;
            });

            Event created = eventService.create(eventToCreate);

            assertNotNull(created);
            assertEquals(10L, created.getId());
            assertEquals("New Event", created.getEventName());
            assertNotNull(created.getCreatedAt());
            assertNotNull(created.getUpdatedAt());
            verify(eventRepository).save(eventArgumentCaptor.capture());
            assertNotNull(eventArgumentCaptor.getValue().getCreatedAt());
        }
    }

    @Nested
    @Description("Update Event Tests")
    public class UpdateEventTests
    {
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
            assertEquals(incomingEvent.getStartDate(), updated.getStartDate());
            assertEquals(incomingEvent.getTicketPrice(), updated.getTicketPrice());

            assertNotNull(updated);
            assertEquals(existingEvent.getCreatedAt(), updated.getCreatedAt());

            verify(eventRepository).findById(existingEvent.getId());
            verify(eventRepository).save(eventArgumentCaptor.capture());
            verify(ticketService).findUserIdsByEventId(existingEvent.getId());
            verify(notificationService, times(userIds.size())).eventUpdated(anyString(), eq(String.valueOf(existingEvent.getId())), eq(incomingEvent.getEventName()));

            Event savedEvent = eventArgumentCaptor.getValue();
            assertEquals(incomingEvent.getEventName(), savedEvent.getEventName());
            assertEquals(existingEvent.getUpdatedAt(), savedEvent.getUpdatedAt());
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
            verify(eventRepository, never()).save(any(Event.class));
            verify(ticketService, never()).findUserIdsByEventId(anyLong());
        }
    }

    @Nested
    @Description("partial update tests")
    public class partialUpdateTests
    {
        @Test
        void partialUpdate_MeaningfulChange_Success()
        {
            Event partialIncoming = new Event();
            partialIncoming.setEventName("Partially Updated Name"); 
            partialIncoming.setTicketPrice(200); 
            partialIncoming.setLocation(null); 
            partialIncoming.setCapacityValue(75); 

            List<String> userIds = List.of("user1");

            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(ticketService.findUserIdsByEventId(existingEvent.getId())).thenReturn(userIds);
            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event updated = eventService.partialUpdate(existingEvent.getId(), partialIncoming);

            assertEquals("Partially Updated Name", updated.getEventName());
            assertEquals(200, updated.getTicketPrice());
            assertEquals(75, updated.getCapacityValue());
            assertEquals(existingEvent.getLocation(), updated.getLocation());
            assertEquals(existingEvent.getDescription(), updated.getDescription());

            verify(eventRepository).findById(existingEvent.getId());
            verify(eventRepository).save(eventArgumentCaptor.capture());
            verify(ticketService).findUserIdsByEventId(existingEvent.getId());
            verify(notificationService).eventUpdated(eq("user1"), eq(String.valueOf(existingEvent.getId())), eq("Partially Updated Name"));

            Event savedEvent = eventArgumentCaptor.getValue();
            assertEquals("Partially Updated Name", savedEvent.getEventName());
        }

        @Test
        void partialUpdate_NoMeaningfulChange_Success()
        {
            Event nonMeaningfulIncoming = new Event();

            nonMeaningfulIncoming.setTicketsSold(25); 

            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event updated = eventService.partialUpdate(existingEvent.getId(), nonMeaningfulIncoming);

            assertEquals(25, updated.getTicketsSold());
            assertEquals(existingEvent.getEventName(), updated.getEventName());

            verify(eventRepository).findById(existingEvent.getId());
            verify(eventRepository).save(existingEvent);
            verify(ticketService, never()).findUserIdsByEventId(anyLong()); 
            verify(notificationService, never()).eventUpdated(anyString(), anyString(), anyString());
        }

        @Test
        void partialUpdate_NotFound_ThrowsException()
        {
            Long nonExistentId = 99L;
            when(eventRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            RuntimeException exception = assertThrows(RuntimeException.class, () -> {
                eventService.partialUpdate(nonExistentId, new Event());
            });

            assertEquals("Event not found", exception.getMessage());
            verify(eventRepository).findById(nonExistentId);
            verify(eventRepository, never()).save(any(Event.class));
        }
    }

    @Nested
    @Description("getById Tests")
    public class GetByIdTests
    {
        @Test
        void getById_Found()
        {
            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            
            Optional<Event> result = eventService.getById(existingEvent.getId());

            assertTrue(result.isPresent());
            assertEquals(existingEvent, result.get());
            verify(eventRepository).findById(existingEvent.getId());
        }

        @Test
        void getById_NotFound() {
            Long nonExistentId = 99L;
            when(eventRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            Optional<Event> result = eventService.getById(nonExistentId);

            assertTrue(result.isEmpty());
            verify(eventRepository).findById(nonExistentId);
        }
    }

    @Nested
    @Description("get all events tests")
    public class GetAllEventsTests
    {
        @Test
        void getAll_FiltersCancelled() {
             Event cancelledEvent = new Event();
             cancelledEvent.setId(3L);
             cancelledEvent.setStatus("CANCELLED");
             cancelledEvent.setEventName("Cancelled Event");

            List<Event> allEvents = Arrays.asList(existingEvent, cancelledEvent); 
            when(eventRepository.findAll()).thenReturn(allEvents);

            List<Event> result = eventService.getAll();

            assertNotNull(result);
            assertEquals(1, result.size());
            assertEquals(existingEvent, result.get(0));
            verify(eventRepository).findAll();
        }
    }

    @Nested
    @DisplayName("Get By Organizer Tests")
    class GetByOrganizerTests {
        @Test
        void getByOrganizer_Success() {
            // Arrange
            String organizerId = "ORG123";
            List<Event> orgEvents = List.of(existingEvent); 
            when(eventRepository.findByOrganizerId(organizerId)).thenReturn(orgEvents);

            List<Event> result = eventService.getByOrganizer(organizerId);

            assertEquals(orgEvents, result);
            verify(eventRepository).findByOrganizerId(organizerId);
        }
    }

    @Nested
    @DisplayName("getByIds Tests")
    class GetByIdsTests {
        @Test
        void getByIds_Success() {

            Set<Long> ids = Set.of(1L, 2L);
            List<Event> events = List.of(existingEvent); 
            when(eventRepository.findAllById(ids)).thenReturn(events);

            List<Event> result = eventService.getByIds(ids);

            assertEquals(events, result);
            verify(eventRepository).findAllById(ids);
        }
    }

    @Nested
    @DisplayName("delete Tests")
    class DeleteTests {
        @Test
        @DisplayName("Should load event and call repository delete when no bookings")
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
    @DisplayName("cancel Tests")
    class CancelTests {
        @Test
        @DisplayName("Should set status to CANCELLED, set timestamp, save, and notify users")
        void cancel_Success() {

            List<String> userIds = List.of("user1", "user2");
            when(eventRepository.findById(existingEvent.getId())).thenReturn(Optional.of(existingEvent));
            when(ticketService.findUserIdsByEventId(existingEvent.getId())).thenReturn(userIds);

            when(eventRepository.save(any(Event.class))).thenAnswer(inv -> inv.getArgument(0));

            Event cancelledEvent = eventService.cancel(existingEvent.getId());

            assertNotNull(cancelledEvent);
            assertEquals("CANCELLED", cancelledEvent.getStatus());
            assertNotNull(cancelledEvent.getCreatedAt());
            assertNotNull(cancelledEvent.getUpdatedAt());

            verify(eventRepository).findById(existingEvent.getId());
            verify(eventRepository).save(eventArgumentCaptor.capture());
            verify(ticketService).findUserIdsByEventId(existingEvent.getId());
            verify(notificationService, times(userIds.size())).eventCancelled(anyString(), eq(String.valueOf(existingEvent.getId())), eq(existingEvent.getEventName()));

            Event savedEvent = eventArgumentCaptor.getValue();
            assertEquals("CANCELLED", savedEvent.getStatus());
            assertNotNull(savedEvent.getCreatedAt());
        }

        @Test
        @DisplayName("Should throw RuntimeException when event not found")
        void cancel_NotFound_ThrowsException() {

            Long nonExistentId = 99L;
            when(eventRepository.findById(nonExistentId)).thenReturn(Optional.empty());

            RuntimeException exception = assertThrows(RuntimeException.class, () -> {
                eventService.cancel(nonExistentId);
            });
            assertEquals("Event not found", exception.getMessage());
            verify(eventRepository).findById(nonExistentId);
            verify(eventRepository, never()).save(any(Event.class));
            verify(ticketService, never()).findUserIdsByEventId(anyLong());
        }
    }
}
