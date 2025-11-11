import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination, Autoplay } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { Link } from 'react-router-dom';

const FeatureEventsCarousel = ({ events }) => {
  const parseDate = (dateStr) => {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  };
  const parseDateTime = (dateStr, timeStr = '00:00:00') => {
    const date = parseDate(dateStr);
    if (!date) return null;
    const [hh = '00', mm = '00', ss = '00'] = (timeStr || '00:00:00').split(':');
    date.setHours(parseInt(hh, 10), parseInt(mm, 10), parseInt(ss, 10), 0);
    return date;
  };

  const now = new Date();
  const isCancelled = (e) => String(e?.status || '').toUpperCase() === 'CANCELLED';
  const getEndDateTime = (e) => {
    if (e?.endDate) return parseDateTime(e.endDate, e.endTime || '23:59:59');
    if (e?.startDate) return parseDateTime(e.startDate, e.startTime || '23:59:59');
    return now;
  };
  const getStartDateTime = (e) => parseDateTime(e.startDate, e.startTime || '00:00:00') || now;

  const upcomingEvents = [...events]
    .filter((event) => !isCancelled(event) && getEndDateTime(event) >= now)
    .sort((a, b) => getStartDateTime(a) - getStartDateTime(b))
    .slice(0, 4);

  return (
    <div className="h-[500px] w-full bg-gradient-to-b from-[#8b5cf6] to-[#1f0736] flex items-center justify-center">
      <Swiper
        modules={[Navigation, Pagination, Autoplay]}
        spaceBetween={0}
        slidesPerView={1}
        navigation
        pagination={{ clickable: true }}
        loop={true}
        autoplay={{
          delay: 4000,
          disableOnInteraction: false,
        }}
        className="h-full w-full"
      >
        {upcomingEvents.map((event) => (
          <SwiperSlide key={event.id}>
            <div className="h-full w-full flex flex-col md:flex-row items-center justify-center p-8 text-white">
              <div className="md:w-1/2 flex justify-center mb-4 md:mb-0">
                <img
                  src={event.imageUrl}
                  alt={event.title}
                  className="w-full max-w-sm h-64 object-cover rounded-lg shadow-lg"
                />
              </div>
              <div className="md:w-1/2 text-center md:text-left max-w-xl md:pl-8">
                <h2 className="text-4xl font-bold mb-2">{event.title}</h2>
                <p className="text-lg mb-1">By {event.organizer}</p>
                <p className="text-md font-light mb-4">{event.description}</p>
                <Link to={`/event/${event.id}`} className="border border-white px-6 py-2 rounded-md hover:bg-white hover:text-black transition-colors duration-300">
                  Learn More
                </Link>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};
export default FeatureEventsCarousel ;
