import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationPopup from './Notification';
import Avatar from '../ProfilePage/Avatar';
import { api } from '../../utils/api';
import FeedbackModal from '../ProfilePage/modals/FeedbackModal';
import iconImg from '../../assets/icon.png';


const NavBar = () => {
  const { currentUser } = useAuth();
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]); 
  const bellContainerRef = useRef(null);
  const [isFeedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackEvent, setFeedbackEvent] = useState(null);
  const [userTickets, setUserTickets] = useState([]);

  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setUserTickets([]);
      return;
    }

    const fetchData = async () => {
      try {
        const [notifRes, ticketsRes] = await Promise.all([
          api.get('/notifications', { params: { userId: currentUser.id } }),
          api.get(`/users/${currentUser.id}/tickets`)
        ]);
        const allNotifications = Array.isArray(notifRes.data) ? notifRes.data : [];
        const allUserTickets = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
        const cancelledEventIds = new Set();
        allUserTickets.forEach(ticket => {
            if (ticket.event && ticket.event.status === 'CANCELLED') {
                cancelledEventIds.add(String(ticket.event.id));
            }
        });
        const filteredNotifications = allNotifications.filter(notification => {
            const isReminder = notification.type === 'FEEDBACK_REMINDER' || notification.type?.startsWith('REMINDER_');
            
            if (isReminder) {
                return !cancelledEventIds.has(notification.eventId);
            }
            return true;
        });

        setNotifications(filteredNotifications);
        setUserTickets(allUserTickets);
      } catch (error) {
        console.error('Failed to fetch initial data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [currentUser]);

  const handleItemClick = async (n) => {
    try {
      if (!n.read) {
        await api.patch(`/notifications/${n.id}/read`);
        setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x));
      }
      setIsPopupOpen(false);
    if (n.type === 'FEEDBACK_REMINDER') {
      const ticket = userTickets.find(t => String(t.event.id) === n.eventId);
      if (ticket) {
        setFeedbackEvent(ticket.event);
        setFeedbackModalOpen(true);
      } else {
        console.error("Event data for feedback not found, navigating to tickets page.");
        navigate('/tickets');
      }
    } else {
      navigate(resolveLink(n));
    } 
    } catch (e) {
      console.error('Failed to mark read:', e);
    }
  };
  const handleFeedbackSubmit = async ({ rating, comments }) => {
    if (!feedbackEvent) return;
    try {
      await api.post('/feedback', {
        userId: currentUser.id,
        eventId: feedbackEvent.id,
        rating,
        comments,
      });
      setFeedbackModalOpen(false);
    } catch (error) {
      console.error("Failed to submit feedback:", error);
    }
  };
  const markAllRead = async () => {
    if (!currentUser) return;
    try {
      await api.post('/notifications/mark-all-read', null, { params: { userId: currentUser.id } });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (e) {
      console.error('Failed to mark all read:', e);
    }
  };

  const clearAll = async () => {
    try {
      const ids = notifications.map(n => n.id);
      await Promise.all(ids.map(id => api.delete(`/notifications/${id}`)));
      setNotifications([]);
    } catch (e) {
      console.error('Failed to clear notifications:', e);
    }
  };

  const resolveLink = (n) => {
      if (n.link) return n.link;
      if (n.type === 'FEEDBACK_REMINDER') return '/tickets';
      if (n.type === 'TICKET_CANCELLED' && n.eventId) return `/event/${n.eventId}`;
      if (n.eventId) return `/event/${n.eventId}`;
      return '/profile';
  };

  return (
    <>
    <header className="fixed top-0 left-0 right-0 z-30 px-4 sm:px-6 lg:px-8 pt-4">
      <div className="max-w-6xl mx-auto">
        <div className="relative h-14 flex items-center justify-between px-4 sm:px-6 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 shadow-sm">
          <div className="flex items-center gap-3">
            <Link to="/explore" className="flex items-center gap-1">
              <img src={iconImg} alt="Logo icon" className="h-6 w-6" />
              <span className="hidden sm:block text-sm font-semibold text-white">WeHopp</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <Link to='/explore' className="text-white/80 hover:text-white transition-colors">Events</Link>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <Link to="/tickets" className="hidden sm:inline-flex items-center rounded-xl px-3 py-1.5 text-sm font-semibold text-white bg-accent hover:bg-[#900433] ring-1 ring-accent/40 transition-colors">
              My Tickets
            </Link>
            
            <div className="relative" ref={bellContainerRef}>
              <button 
                onClick={() => setIsPopupOpen(prev => !prev)} 
                className="text-white/70 p-2 rounded-xl hover:bg-white/10 hover:text-white transition-colors"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 block h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-gray-800"></span>
                )}
              </button>
              
              {isPopupOpen && (
                <NotificationPopup 
                  notifications={notifications}
                  onClose={() => setIsPopupOpen(false)}
                  onItemClick={handleItemClick}
                  onMarkAllRead={markAllRead}
                  onClearAll={clearAll}
                  anchorRef={bellContainerRef}
                />
              )}
            </div>

            {currentUser && (
              <Link to="/profile">
                <Avatar name={currentUser.username} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
      {isFeedbackModalOpen && (
        <FeedbackModal
          event={feedbackEvent} 
          onClose={() => setFeedbackModalOpen(false)}
          onSubmit={handleFeedbackSubmit}
        />
      )}
    </>
  );
};

export default NavBar;