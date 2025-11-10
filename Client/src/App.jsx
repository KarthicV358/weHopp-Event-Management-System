import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import EventDetailPage from './components/EventDetails/EventDetailsPage';
import LandingPage from './components/LandingPage/LandingPage';
import UserPage from './components/LandingPage/UserPage';
import AdminPage from './components/LandingPage/AdminPage';
import ProtectedRoute from './components/LandingPage/ProtectedRoute';
import HomePage from './components/EventExplore/HomePage.jsx';
import PaymentPage from './components/PaymentProcess/PaymentPage.jsx';
import MyTicketsPage from './components/PaymentProcess/MyTicketsPage.jsx';
import ProfilePage from './components/ProfilePage/ProfilePage.jsx';
import OrganizerHomePage from './components/OrganizerPage/OrganizerHomePage.jsx';
import OrganizerEventAnalyticsPage from './components/OrganizerPage/OrganizerEventAnalyticsPage.jsx';
import CreateEvent from './components/CreateEvent/CreateEvent.jsx';
import OrganizerProfilePage from './components/OrganizerPage/OrganizerProfilePage.jsx';
import { api } from './utils/api';

function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await api.get('/events');
        
        
        const transformedData = response.data.map(event => ({
          ...event,
          date: `${event.startDate}T${event.startTime}:00.000Z`,
          title: event.eventName,
          imageUrl: event.imageData,
          price: event.ticketPrice
        }));

        setEvents(transformedData);
      } catch (e) {
       
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
  }, []);

  if (loading) return <div className="h-screen text-white text-center p-10">Loading events...</div>;
  if (error) return <div className="h-screen text-red-500 text-center p-10">Error fetching data: {error}</div>;

  return (
    <div className="relative min-h-screen bg-[#1f0736]">

      <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<UserPage />} />
      <Route path="/register" element={<UserPage />} />
      <Route path="/organizer-login" element={<AdminPage />} />
      <Route path="/organizer-register" element={<AdminPage />} />
      
      <Route element={<ProtectedRoute allowedRoles={['USER']} />}>
        <Route path="/explore" element={<HomePage events={events} />} />
        <Route path="/event/:id" element={<EventDetailPage />} />
        <Route path="/payment" element={<PaymentPage />} />
        <Route path="/tickets" element={<MyTicketsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      
      <Route element={<ProtectedRoute allowedRoles={['ORGANIZER']} />}>
        <Route path="/organizer" element={<OrganizerHomePage />} />
        <Route path="/organizer/event/:id/analytics" element={<OrganizerEventAnalyticsPage />} />
        <Route path="/create" element={<CreateEvent />} />
        <Route path="/organizer/event/:id/edit" element={<CreateEvent />} />
        <Route path="/organizer/profile" element={<OrganizerProfilePage />} />
      </Route>
    </Routes>
    </div>
  );
}

export default App;