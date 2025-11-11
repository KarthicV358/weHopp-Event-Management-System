import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import OrganizerEventCard from './OrganizerEventCard';
import { useNavigate } from 'react-router-dom';
import OrgNav from './OrgNav';
import DeleteModal from '../CreateEvent/DeleteModal';
import ManageEventModal from './ManageEventModal';
import { api } from '../../utils/api';

const OrganizerHomePage = () => {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [myEvents, setMyEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState(''); 
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (currentUser) {
      api.get(`/events?organizerId=${currentUser.id}`)
        .then(res => setMyEvents(Array.isArray(res.data) ? res.data : []))
        .catch(err => console.error("Failed to fetch events:", err))
        .finally(() => setLoading(false));
    }
  }, [currentUser]);

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const now = new Date();
    const upcoming = myEvents.filter(event => {
      const eventDate = new Date(`${event.endDate}T${event.endTime}`);
      return eventDate >= now && event.status !== 'CANCELLED';
    });
    const past = myEvents.filter(event => {
      const eventDate = new Date(`${event.endDate}T${event.endTime}`);
      return eventDate < now || event.status === 'CANCELLED';
    });

    return { upcomingEvents : upcoming, pastEvents : past };
  }, [myEvents]);

  const openManageModal = (event) => {
    setSelectedEvent(event);
    setIsManageModalOpen(true);
  };

  const handleEdit = () => {
    setIsManageModalOpen(false);
    navigate(`/organizer/event/${selectedEvent.id}/edit`, { state: { mode: 'edit', event: selectedEvent } });
  };
  
  const handleDeleteConfirm = () => {
    setIsManageModalOpen(false); 
    setDeleteErrorMessage('');
    setIsDeleteModalOpen(true); 
  };

  const handleCancelConfirm = () => {
    setIsManageModalOpen(false);
    setIsCancelConfirmOpen(true);
  };

  const handleDelete = async () => {
    try {
      const res = await api.delete(`/events/${selectedEvent.id}`, { validateStatus: s => s < 500 });
      if (res.status === 204) {
        setMyEvents(prev => prev.filter(event => event.id !== selectedEvent.id));
        setIsDeleteModalOpen(false);
        setSelectedEvent(null);
        setDeleteErrorMessage('');
      } else if (res.status === 400) {
        const msg = res?.data?.message || 'Cannot delete this event.';
        setDeleteErrorMessage(msg);
      } else {
        setDeleteErrorMessage('Failed to delete event.');
      }
    } catch (error) {
      const msg = error?.response?.data?.message || 'Failed to delete event.';
      setDeleteErrorMessage(msg);
    }
  };

  const handleCancel = async () => {
    try {
      await api.post(`/events/${selectedEvent.id}/cancel`);
      setMyEvents(prev => prev.map(ev => ev.id === selectedEvent.id ? { ...ev, status: 'CANCELLED' } : ev));
    } catch (e) {
      console.error('Failed to cancel event', e);
    } finally {
      setIsCancelConfirmOpen(false);
      setSelectedEvent(null);
    }
  };

  return (
    <>
    <div className="bg-[#1f0736] min-h-screen">
    <div className="absolute top-0 left-0 w-full z-20">
        <OrgNav />
    </div>

      <main className="relative z-10 max-w-5xl mx-auto py-24 px-4">
        <div className="flex items-center gap-2 p-1 bg-white/5 border border-white/10 rounded-lg w-fit mb-8">
          <button onClick={() => setActiveTab('upcoming')} className={`px-4 py-1.5 rounded-md text-sm font-semibold transition ${activeTab === 'upcoming' ? 'bg-accent text-white shadow' : 'text-white/80 hover:bg-white/5'}`}>Upcoming</button>
          <button onClick={() => setActiveTab('past')} className={`px-4 py-1.5 rounded-md text-sm font-semibold transition ${activeTab === 'past' ? 'bg-accent text-white shadow' : 'text-white/80 hover:bg-white/5'}`}>Past</button>
        </div>
        <div className='space-y-6 flex flex-col'>
        {loading ? <p className="text-white/70">Loading events...</p> : 
        (activeTab === 'upcoming' ? 
          upcomingEvents.map(event => <OrganizerEventCard key={event.id} event={event} onManageClick={openManageModal} />)
          : pastEvents.map(event => <OrganizerEventCard key={event.id} event={event} isPast={true} />)
          )}
          </div>
      </main>
    </div>
     <ManageEventModal 
        open={isManageModalOpen}
        onClose={() => setIsManageModalOpen(false)}
        onEdit={handleEdit}
        onDelete={handleDeleteConfirm}
        onCancel={handleCancelConfirm}
        event={selectedEvent}
      />
      <DeleteModal
        open={isDeleteModalOpen}
        onClose={() => { setIsDeleteModalOpen(false); setSelectedEvent(null); setDeleteErrorMessage(''); }}
        onConfirm={handleDelete}
        title="Confirm Deletion"
        message="Are you sure? This action is permanent and cannot be undone."
        errorMessage={deleteErrorMessage}
      />
      <DeleteModal
        open={isCancelConfirmOpen}
        onClose={() => setIsCancelConfirmOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Event"
        message="Cancel this event? Attendees will no longer be able to register. (Data kept)."
        confirmText="Confirm Cancel"
      />
      </>
  );
};

export default OrganizerHomePage;