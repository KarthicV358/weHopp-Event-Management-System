import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../utils/api'; 
import {useAuth} from '../../context/AuthContext'
import NavBar from '../EventExplore/NavBar';
import { getTicketStatus } from '../../utils/formatters';
import placeholder from '../../assets/thumbnail.jpg';
import AlreadyBookedModal from './AlreadyBookedModal';

const EventDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {currentUser} = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userHasBooked, setUserHasBooked] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const response = await api.get(`/events/${id}`);
        setEvent(response.data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [id]);

  useEffect(() => {
      if (event && currentUser?.id && id) {
          const checkBookingStatus = async () => {
            try {
                const res = await api.get(`/users/${currentUser.id}/tickets`, { 
                    params: { 
                        eventId: id,
                        status: 'Confirmed'
                    } 
                });
                setUserHasBooked(res.data.length > 0);
            } catch (err) {
                  console.error("Failed to check ticket status:", err);
                  setUserHasBooked(false);
              }
          };
          checkBookingStatus();
      }
  }, [event, currentUser, id]);

  const handleBookClick = (e) => {
    e.preventDefault();
    if(userHasBooked)
    {
      setModalOpen(true);
    }
    else{
      navigate('/payment', {state: {event}});
    }
  }

  const handleViewTickets = () => {
    setModalOpen(false);
    navigate('/tickets');
  }

  const handleContinue = () => {
    setModalOpen(false);
    navigate('/payment', {state: {event}});
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });
  };
  const ticketStatus = getTicketStatus(event);

  if (loading) return <div className="bg-[#1f0736] h-screen text-white text-center p-10 pt-24">Loading Event Details...</div>;
  if (error) return <div className="bg-[#1f0736] h-screen text-red-500 text-center p-10 pt-24">Error: {error}</div>;
  if (!event) return null; 
  const isCancelled = event.status === 'CANCELLED';
  const isVirtual = event.location.startsWith('http');
  const imgSrc = (() => {
    const s = String(event.imageData || '');
    if (s.startsWith('data:') || s.startsWith('http')) return s;
    return placeholder;
  })();
  return (
    <div className="bg-[#1f0736] text-white min-h-screen sm:p-28 pt-28">
            <div className="absolute top-0 left-0 w-full z-20">
        <NavBar />
      </div>
      <div className="container mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1">
          <img src={imgSrc} alt={event.eventName} className="w-full h-auto object-cover rounded-lg shadow-lg" />
        </div>
        <div className="md:col-span-2 space-y-6">
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-3">{event.eventName} {isCancelled && <span className="text-sm px-2 py-1 bg-amber-500/20 text-amber-300 rounded">Cancelled</span>}</h1>
          <div className="bg-white/5 p-6 rounded-lg">
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-gray-400 text-sm">Start Date</p><p className="font-semibold text-base">{formatDate(event.startDate)}</p></div>
              <div><p className="text-gray-400 text-sm">Start Time</p><p className="font-semibold text-base">{event.startTime}</p></div>
              <div><p className="text-gray-400 text-sm">End Date</p><p className="font-semibold text-base">{formatDate(event.endDate)}</p></div>
              <div><p className="text-gray-400 text-sm">End Time</p><p className="font-semibold text-base">{event.endTime}</p></div>
            </div>
          </div>
          <div className="bg-white/5 p-6 rounded-lg">
            <h2 className="text-xl font-bold mb-4">Event Details</h2>
            <p className="text-gray-400 text-sm">Location</p>
            <div className="font-semibold mb-4">
               {isVirtual ? (
                                <>
                                    <p className="font-semibold text-sky-400 mb-2">This is a virtual event.</p>
                                </>
                            ) : (
                                <>
                                    <p className="font-semibold mb-2">{event.location}</p>
                                    <div className="mt-2">
                                        <iframe
                                            title="Event Location"
                                            width="100%"
                                            height="100"
                                            loading="lazy"
                                            allowFullScreen
                                            className="rounded-lg border border-white/20"
                                            src={`https://maps.google.com/maps?q=${encodeURIComponent(event.location)}&output=embed`}
                                        ></iframe>
                                        <p className="text-xs text-gray-500 mt-2">
                                            Map not loading or incorrect?{' '}
                                            <a href={`https://maps.google.com/maps?q=$q=${encodeURIComponent(event.location)}`} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
                                                View on Google Maps
                                            </a> or contact the organizer.
                                        </p>
                                    </div>
                                </>
                            )}
            </div>
            <p className="text-gray-400 text-sm">Description</p><p>{event.description}</p>
          </div>
          <div className="bg-white/5 p-6 rounded-lg">
             <h2 className="text-xl font-bold mb-4">Event Options</h2>
             <div className="space-y-3">
                <div className="flex justify-between items-center"><span className="text-gray-400">Tickets</span> <span className="font-bold text-blue-400">₹{event.ticketPrice}</span></div>
                <div className="flex justify-between items-center border-t border-white/10 pt-3"><span className="text-gray-400">Category</span> <span className="font-bold text-blue-400">{event.category}</span></div>
             </div>
          </div>
          {
            isCancelled ? (
              <div className="w-full bg-amber-600/20 border border-amber-500/40 text-amber-200 font-semibold py-3 px-4 rounded-lg text-center">This event has been cancelled.</div>
            ) : ticketStatus.isSoldOut ? (
              <button disabled className="w-full bg-red-600 text-white font-bold py-3 px-4 rounded-lg cursor-not-allowed">
                Sold Out</button>
            ) : (
              <button onClick={handleBookClick} className="w-full bg-secondary-accent hover:bg-white/20 text-white font-bold py-3 px-4 rounded-lg transition-colors">
                Book Tickets
              </button>
            )
          }
          
        </div>
      </div>
      <AlreadyBookedModal 
        open={modalOpen} 
        onViewTickets={handleViewTickets}
        onContinue={handleContinue}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
};

export default EventDetailPage;