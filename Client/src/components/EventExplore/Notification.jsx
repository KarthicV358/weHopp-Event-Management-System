import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

const typeStyles = {
  feedback: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  reminder: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  update: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  BOOKING_CONFIRMED: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  EVENT_UPDATED: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  EVENT_CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  REMINDER_STARTING_SOON: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  FEEDBACK_REMINDER: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  REMINDER_T24H: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  REMINDER_T1H: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  ORG_REMINDER_T24H: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  ORG_REMINDER_T1H: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  ORG_FEEDBACK_RECEIVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  TICKET_CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

const NotificationPopup = ({ notifications = [], onClose, onItemClick, onMarkAllRead, onClearAll, anchorRef, variant = 'user' }) => {
  const popupRef = useRef();

  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedInsidePopup = popupRef.current && popupRef.current.contains(event.target);
      const clickedAnchor = anchorRef?.current && anchorRef.current.contains(event.target);
      if (!clickedInsidePopup && !clickedAnchor) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose, anchorRef]);

  const resolveLink = (n) => {
    if (n.link) return n.link;

    if (variant === 'organizer') {
      if (n.eventId) return `/organizer/event/${n.eventId}/analytics`;
      return '/organizer';
    }

    if (n.type?.startsWith('ORG_') && n.eventId) return `/organizer/event/${n.eventId}/analytics`;
    if ((n.type === 'EVENT_UPDATED' || n.type === 'EVENT_CANCELLED' || n.type?.startsWith('REMINDER')) && n.eventId) {
      return `/event/${n.eventId}`;
    }
    if (n.type === 'FEEDBACK_REMINDER') return '/tickets';
    if (n.eventId) return `/event/${n.eventId}`;
    return '/profile';
  };

  return (
    <div
      ref={popupRef}
      className="absolute top-16 right-0 w-80 bg-gray-900/80 backdrop-blur-lg border border-white/20 rounded-xl shadow-2xl text-white z-40"
    >
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <h3 className="font-bold text-lg">Notifications</h3>
        <div className="flex items-center gap-2">
          <button onClick={onMarkAllRead} className="text-xs px-2 py-1 rounded bg-white/10 hover:bg-white/20">Mark all read</button>
          <button onClick={onClearAll} className="text-xs px-2 py-1 rounded bg-white/10 hover:bg-white/20">Clear all</button>
        </div>
      </div>
      <div className="p-2 max-h-80 overflow-y-auto">
        {notifications.length > 0 ? (
          notifications.map((n) => {
            const isFeedback = n.type === 'FEEDBACK_REMINDER';
            const to = isFeedback ? undefined : resolveLink(n);
            const itemClasses = `block p-3 rounded-lg hover:bg-white/10 cursor-pointer ${n.read ? 'opacity-70' : ''}`;
            return (
              isFeedback ? (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onItemClick?.(n)}
                  onKeyDown={(e) => { if (e.key === 'Enter') onItemClick?.(n); }}
                  className={itemClasses}
                >
                  <p className="font-semibold text-sm">{n.title}</p>
                  <p className={`text-xs mt-1 border rounded px-2 py-1 inline-block ${typeStyles[n.type] || 'text-gray-300 border-white/20'}`}>{n.message}</p>
                </div>
              ) : (
                <Link
                  key={n.id}
                  to={to}
                  onClick={() => onItemClick?.(n)}
                  className={itemClasses}
                >
                  <p className="font-semibold text-sm">{n.title}</p>
                  <p className={`text-xs mt-1 border rounded px-2 py-1 inline-block ${typeStyles[n.type] || 'text-gray-300 border-white/20'}`}>{n.message}</p>
                </Link>
              )
            );
          })
        ) : (
          <div className="p-4 text-center">
            <p className="text-sm text-gray-400">No new notifications.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationPopup;