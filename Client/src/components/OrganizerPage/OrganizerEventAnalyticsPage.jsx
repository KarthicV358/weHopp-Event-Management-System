import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import OrgNav from './OrgNav';
import { api } from '../../utils/api';
import Avatar from '../ProfilePage/Avatar';


const RatingsChart = ({ averageRating, totalReviews, distribution }) => {
    if (totalReviews === 0) {
        return (
          <div className="text-white/70 text-sm">No ratings yet.</div>
        );
    }

    const ratingLevels = [5, 4, 3, 2, 1];

    return (
        <div className="flex gap-6 items-start border-b border-white/10 pb-5 mb-5">
            <div className="flex-shrink-0 text-center">
                <p className="text-5xl font-extrabold text-white leading-none">{averageRating}</p>
                <div className="flex justify-center mt-2">
                    {[...Array(5)].map((_, i) => (
                        <Star key={i} size={16} className={i < Math.round(averageRating) ? 'text-yellow-400 fill-current' : 'text-white/30'} />
                    ))}
                </div>
                <p className="text-xs text-white/70 mt-2">{totalReviews} reviews</p>
            </div>
            <div className="w-full">
                {ratingLevels.map(level => {
                    const count = distribution[level] || 0;
                    const percentage = totalReviews ? (count / totalReviews) * 100 : 0;
                    return (
                        <div key={level} className="flex items-center gap-3 my-2">
                            <span className="text-xs font-medium text-white/80 w-4 text-right">{level}</span>
                            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                                <div
                                    className="h-2 rounded-full bg-accent"
                                    style={{ width: `${percentage}%` }}
                                ></div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};


const OrganizerEventAnalyticsPage = () => {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usersById, setUsersById] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [eventRes, feedbackRes] = await Promise.all([
          api.get(`/events/${id}`),
          api.get(`/feedback/event/${id}`)  
        ]);
        setEvent(eventRes.data);
        const feedbackData = Array.isArray(feedbackRes.data) ? feedbackRes.data : [];
        setFeedback(feedbackData);

        const prefilled = {};
        feedbackData.forEach(f => {
          const uid = f?.user?.id;
          if (uid && !prefilled[uid]) {
            const nm = f.user.username || f.user.name || f.user.email || `User ${uid}`;
            prefilled[uid] = nm;
          }
        });

        const uniqueIds = [...new Set(
          feedbackData
            .map(f => f.userId || f?.user?.id)
            .filter(Boolean)
        )];

        const missingIds = uniqueIds.filter(uid => !prefilled[uid]);
        if (missingIds.length) {
          const results = await Promise.all(missingIds.map(uid => api.get(`/users/${uid}`).catch(() => null)));
          results.forEach(res => {
            const u = res?.data;
            if (u?.id) prefilled[u.id] = u.username || u.name || u.email || `User ${u.id}`;
          });
        }
        setUsersById(prefilled);
      } catch (error) {
        console.error("Failed to fetch analytics data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const formatDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  if (loading) return <div className="bg-[#1f0736] min-h-screen flex items-center justify-center text-white/80">Loading Analytics...</div>;
  if (!event) return <div className="bg-[#1f0736] min-h-screen flex items-center justify-center text-white/80">Event not found.</div>;

  const revenue = (event.ticketsSold || 0) * (event.ticketPrice || 0);
  const averageRating = feedback.length > 0 ? (feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length).toFixed(1) : 'NA';

  const ratingDistribution = feedback.reduce((acc, f) => {
    acc[f.rating] = (acc[f.rating] || 0) + 1;
    return acc;
  }, { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });


  return (
    <div className="bg-[#1f0736] min-h-screen text-white">
      <div className="absolute top-0 left-0 w-full z-20">
        <OrgNav />
    </div>
      <main className="max-w-6xl mx-auto py-24 px-4 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          {/* Header */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h1 className="text-2xl md:text-3xl font-extrabold">{event.eventName}</h1>
                <p className="text-sm text-white/70 mt-1">{formatDate(event.startDate)} • {event.startTime} — {event.endTime} • {event.location}</p>
              </div>
              <Link to="/organizer" className="inline-flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-[#4f25b0] transition">← Back to Events</Link>
            </div>
          </div>

          {/* Feedback */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-4">Feedback ({feedback.length})</h2>
              <RatingsChart 
                averageRating={averageRating === 'NA' ? 0 : Number(averageRating)}
                totalReviews={feedback.length}
                distribution={ratingDistribution}
              />
            <div className="space-y-4 max-h-[28rem] overflow-y-auto pr-1">
              {feedback.length > 0 ? feedback.map(fb => {
                const uid = fb.userId || fb?.user?.id;
                const name = fb?.user?.username || fb?.user?.name || fb.userName || usersById[uid] || 'Anonymous';
                return (
                <div key={fb.id} className="pt-3 border-t border-white/10">
                  {/* Reviewer chip */}
                  <div className="flex items-center gap-2">
                    <Avatar name={name} />
                    <span className="text-sm text-white/90 font-medium">{name}</span>
                  </div>
                  {/* Ratings row */}
                  <div className="mt-2 flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={16} className={i < fb.rating ? 'text-yellow-400 fill-current' : 'text-white/30'} />
                    ))}
                  </div>
                  <p className="text-white mt-2">{fb.comments}</p>
                </div>
              );}) : <p className="text-white/70">No feedback has been submitted for this event yet.</p>}
            </div>
          </div>
        </div>
        {/* Stats */}
        <div className="space-y-8">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-4">Stats</h2>
            <div className="space-y-4">
              <div className="flex justify-between items-baseline"><span className="text-white/80">Tickets Sold</span> <span className="font-bold text-2xl">{event.ticketsSold || 0}</span></div>
              <div className="flex justify-between items-baseline"><span className="text-white/80">Revenue</span> <span className="font-bold text-2xl">₹{revenue.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between items-baseline"><span className="text-white/80">Avg. Rating</span> <span className="font-bold text-2xl">{averageRating} <span className="text-white/60 text-base">/ 5</span></span></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default OrganizerEventAnalyticsPage;