import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import TicketSummary from '../PaymentProcess/TicketSummary';
import NavBar from '../EventExplore/NavBar';
import {api} from '../../utils/api'
import upiImg from '../../assets/upi.png';
import cardImg from '../../assets/card.png';
import { TicketQuantityModal } from './TicketQuantityModal';

const PaymentFlowModal = ({ initialStep, onClose, onCancel, onPaymentSuccess, customUpiId }) => {
  const [step, setStep] = useState(initialStep);

  useEffect(() => {
    if (step === 'processing') {
      const timer = setTimeout(() => {
        onPaymentSuccess();
        setStep('confirmed');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [step, onPaymentSuccess]);

  const handleAction = () => {
    setStep('processing');
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl p-8 w-full max-w-sm relative text-center text-slate-800">
        <button onClick={step === 'confirmed' ? onClose : onCancel} className="absolute top-2 right-4 text-3xl font-bold text-gray-700 hover:text-black">&times;</button>
        
        {step === 'upi-id' && (
          <>
            <h3 className="font-bold text-xl mb-4">Pay with UPI ID</h3>
            <p className="text-gray-600 mb-4">A payment request will be sent to:</p>
            <p className="w-full p-3 border rounded-lg text-center font-semibold bg-gray-100">{customUpiId}</p>
            <button onClick={handleAction} className="w-full mt-4 bg-purple-600 text-white font-bold py-3 px-6 rounded-lg text-lg hover:bg-opacity-90">Send Request</button>
          </>
        )}
        {step === 'processing' && (
          <>
            <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-purple-600 mx-auto"></div>
            <p className="text-xl font-medium mt-6">Processing Payment...</p>
            <p className="text-gray-500">Please wait...</p>
          </>
        )}
        {step === 'confirmed' && (
          <>
            <h2 className="text-3xl font-bold text-green-600 mb-4">Booking Confirmed!</h2>
            <p className="text-gray-600">Your ticket has been generated successfully.</p>
            <button onClick={onClose} className="w-full mt-6 bg-accent text-white font-bold py-3 rounded-lg text-lg hover:bg-opacity-90">
              View My Tickets
            </button>
          </>
        )}
      </div>
    </div>
  );
};


// --- Main PaymentPage Component ---
const PaymentPage = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const event = state?.event;
  const isFree = Number(event?.ticketPrice || 0) <= 0;
  const isVirtual = typeof event?.location === 'string' && event.location.startsWith('http');
  const capacity = Number(event?.capacityValue || 0);
  const ticketsSold = Number(event?.ticketsSold || 0);
  const remaining = capacity > 0 ? Math.max(0, capacity - ticketsSold) : 9999;

  // validation helper executed before quantity modal
  const validatePaymentDetails = () => {
    if (isFree) return true; 
    if (selectedMethod && selectedMethod !== 'any-upi') {
      const cvv = cvvs[selectedMethod] || '';
      if (!/^\d{3}$/.test(cvv)) {
        alert('Please enter a valid 3-digit CVV for the selected card.');
        return false;
      }
    }
    if (selectedMethod === 'any-upi') {
      if (!customUpiId || !/^\w[\w.-]{1,}@\w{2,}$/.test(customUpiId)) {
        alert('Please enter a valid UPI ID (e.g., yourname@bank).');
        return false;
      }
    }
    return true;
  };

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [customUpiId, setCustomUpiId] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState('');
  const [loading, setLoading] = useState(true);

  const [isQuantityModalOpen, setIsQuantityModalOpen] = useState(false);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [cvvs, setCvvs] = useState({});

  useEffect(() => {
    if (currentUser) {
      api.get(`/paymentMethods?userId=${currentUser.id}`)
        .then(res => {
          const methods = res.data;
          setPaymentMethods(methods);
          if (methods.length > 0) {
            const defaultMethod = methods.find(m => m.default);
            setSelectedMethod(defaultMethod ? defaultMethod.id : methods[0].id);
          } else {
            setSelectedMethod('any-upi'); 
          }
        })
        .catch(() => {
          setPaymentMethods([]);
          setSelectedMethod('any-upi'); 
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [currentUser]);
  useEffect(() => {
    if (!event) {
      navigate('/explore');
    }
  }, [event, navigate]);

const handlePaymentSuccess = async () => {
    if (!currentUser || !event) return;
    try {
        await api.post(`/users/${currentUser.id}/tickets`, {
            eventId: event.id, 
            quantity : ticketQuantity
        });
      await api.post('/notifications', {
        userId: currentUser.id,
        type: 'BOOKING_CONFIRMED',
        title: event.eventName,
        message: `Your booking for ${ticketQuantity} ticket(s) is confirmed. See details.`,
        link: `/event/${event.id}`,
      });
    } catch (error) {
        console.error("Failed to book ticket:", error);
        alert("There was an error booking your ticket. Please try again.");
    }
};  


  const proceedToPayment = () => {
    // Guard: cannot book beyond remaining
    if (!isVirtual && capacity > 0 && ticketQuantity > remaining) {
      alert(`Only ${remaining} ticket(s) left for this event.`);
      return;
    }
    // Short-circuit payment for free events
    if (isFree) {
      setModalContent('confirmed');
      setIsModalOpen(true);
      handlePaymentSuccess();
      return;
    }
    // We already validated CVV/UPI before opening quantity modal; set modal based on method
    if (selectedMethod === 'any-upi') {
      setModalContent('upi-id');
    } else {
      setModalContent('processing');
    }
    setIsModalOpen(true);
  };

  const handleContinue = () => {
    if (!event) return;
    // Validate payment details BEFORE showing quantity modal or processing virtual event
    if (!validatePaymentDetails()) return;
    if (isVirtual) {
      proceedToPayment();
      return;
    }
    setIsQuantityModalOpen(true);
  };

  const handleQuantityConfirm = async () => {
    setIsQuantityModalOpen(false);
    if (isFree) {
      // Directly confirm booking for free events
      setModalContent('confirmed');
      setIsModalOpen(true);
      await handlePaymentSuccess();
      return;
    }
    proceedToPayment();
  };

  const handleModalCloseAndNavigate = () => {
    setIsModalOpen(false);
    navigate('/tickets');
  };

  if (loading) return <div className="pt-28 text-center text-white">Loading payment options...</div>;
  if (!event) return null;

  const savedCards = paymentMethods.filter(m => m.type === 'card');

  return (
    <>
      <div className="absolute top-0 left-0 w-full z-20"><NavBar /></div>
      <main className="max-w-6xl mx-auto pt-28 pb-12 px-4">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
          <div className="w-full md:w-3/5 space-y-8">
            <div className="bg-white/5 rounded-xl p-4 sm:p-6 space-y-4 border border-white/10 shadow-sm">
              <h1 className="text-3xl font-bold text-white mb-6">{isFree ? 'Confirm your booking' : 'Confirm your payment'}</h1>
              {!isFree && <h3 className="text-lg font-bold text-white mb-4">Select a Payment Method</h3>}
              {isFree && <p className="text-sm text-white/70">This event is free. No payment required.</p>}
              
              {!isFree && (
              <div className="space-y-4">
                {savedCards.map(card => (
                  <label key={card.id} className="flex items-center gap-4 cursor-pointer w-full p-4 rounded-xl bg-black/30 border border-white/20 has-[:checked]:border-sky-500">
                    <img src={cardImg} alt="Card" className="h-8 w-8" />
                    <div className="flex-1">
                      <span className="block text-white font-semibold">{card.brand} •••• {card.account.slice(-4)}</span>
                      <span className="block text-xs text-gray-400">Exp: {card.expiry}</span>
                    </div>
                    {selectedMethod === card.id && (
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        placeholder="CVV"
                        value={cvvs[card.id] || ''}
                        onChange={(e) => {
                          const onlyDigits = e.target.value.replace(/\D/g, '').slice(0, 3);
                          setCvvs(prev => ({ ...prev, [card.id]: onlyDigits }));
                        }}
                        className="w-20 text-center bg-white/10 border border-white/20 rounded-lg text-white px-2 py-2 tracking-widest"
                        aria-label={`CVV for card ending ${card.account.slice(-4)}`}
                      />
                    )}
                    <input type="radio" name="paymentMethod" value={card.id} checked={selectedMethod === card.id} onChange={() => setSelectedMethod(card.id)} className="h-5 w-5 text-sky-500"/>
                  </label>
                ))}

                {/* UPI Section */}
                <label className="flex flex-col gap-2 p-4 rounded-xl bg-black/30 border border-white/20 has-[:checked]:border-sky-500">
                  <div className="flex items-center gap-4 cursor-pointer w-full">
                    <img src={upiImg} alt="UPI" className="h-8 w-8" />
                    <div className="flex-1">
                      <span className="block text-white font-semibold">Pay by any UPI ID</span>
                      <span className="block text-xs text-gray-400">Enter your UPI ID below</span>
                    </div>
                    <input type="radio" name="paymentMethod" value="any-upi" checked={selectedMethod === 'any-upi'} onChange={() => setSelectedMethod('any-upi')} className="h-5 w-5 text-sky-500"/>
                  </div>
                  {selectedMethod === 'any-upi' && (
                    <div className="w-full mt-2">
                      <input type="text" placeholder="yourname@bank" value={customUpiId} onChange={e => setCustomUpiId(e.target.value)} className="w-full p-3 bg-white/10 border border-white/20 rounded-lg text-center text-white" />
                    </div>
                  )}
                </label>
              </div>
              )}

            </div>
            <div>
              <button onClick={handleContinue} className="w-full bg-accent text-white font-bold py-3 rounded-lg text-lg hover:bg-[#900433] transition">
                {isFree ? 'Continue' : 'Continue'}
              </button>
            </div>
          </div>
          <div className="w-full md:w-1/3 flex justify-center">
            <div className="sticky top-28 w-full">
              <TicketSummary event={event} />
            </div>
          </div>
        </div>
        {/* Render quantity modal only for in-person events */}
        {!isVirtual && (
          <TicketQuantityModal
            isOpen={isQuantityModalOpen}
            onClose={() => setIsQuantityModalOpen(false)}
            onConfirm={handleQuantityConfirm}
            quantity={ticketQuantity}
            setQuantity={setTicketQuantity}
            maxTickets={capacity > 0 ? Math.min(10, remaining) : 10}
          />
        )}
        {isModalOpen && <PaymentFlowModal
          initialStep={modalContent}
          event={event}
          customUpiId={customUpiId}
          onClose={handleModalCloseAndNavigate}
          onCancel={() => setIsModalOpen(false)}
          onPaymentSuccess={handlePaymentSuccess}
        />}
      </main>
    </>
  );
};

export default PaymentPage;