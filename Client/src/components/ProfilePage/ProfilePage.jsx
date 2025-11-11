import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import Avatar from './Avatar';
import TicketModal from '../PaymentProcess/TicketModal';
import NavBar from '../EventExplore/NavBar';
import { formatDate, formatTime } from '../../utils/formatters';
import { useNavigate } from 'react-router-dom';
import { api } from '../../utils/api'
import CountdownTimer from './CountdownTimer';
import EditProfileModal from './modals/EditProfileModal';
import ChangePasswordModal from './modals/ChangePasswordModal';
import PaymentMethodsModal from './modals/PaymentMethodsModal';

const ProfilePage = () => {
  const [upcomingTickets, setUpcomingTickets] = useState([]);
  const [pastTickets, setPastTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editValues, setEditValues] = useState({ username: '', email: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [pwValues, setPwValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const { currentUser, logout, updateUser, changePassword } = useAuth();
  const navigate = useNavigate();

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [pmForm, setPmForm] = useState({ type: 'card', cardNumber: '', name: '', expiry: '', bank: '' });
  const [pmError, setPmError] = useState(null);
  const [pmSaving, setPmSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!currentUser?.id) { setLoading(false); return; }
    const fetchData = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/users/${currentUser.id}/tickets`);
        const userTickets = Array.isArray(response.data) ? response.data : [];
        const now = new Date();
        const getEndDT = (e) => e?.endDate
          ? new Date(`${e.endDate}T${e.endTime || '23:59:59'}`)
          : new Date(`${e.startDate}T${e.endTime || '23:59:59'}`);
        const upcoming = new Map();
        const past = new Map();
        userTickets.forEach(ticket => {
          if (ticket.status !== 'Confirmed' || !ticket.event || ticket.event.status === 'CANCELLED') {
            return;
          }
          const endAt = getEndDT(ticket.event);
          if (endAt >= now) {
            if(!upcoming.has(ticket.event.id)){
              upcoming.set(ticket.event.id, ticket);
            }
          } else {
            if(!past.has(ticket.event.id)){
              past.set(ticket.event.id, ticket);
            }
          }
        });
        setUpcomingTickets(Array.from(upcoming.values()));
        setPastTickets(Array.from(past.values()));

      } catch (error) {
        console.error('Failed to fetch profile data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [currentUser?.id]);

  // --- Payment Method Fetching Logic ---
  const fetchPaymentMethods = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const response = await api.get(`/paymentMethods?userId=${currentUser.id}`);
      setPaymentMethods(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Failed to fetch payment methods:", error);
      setPmError("Could not load your payment methods.");
    }
  }, [currentUser?.id]);
  
  useEffect(() => {
    if (paymentOpen) {
      fetchPaymentMethods();
    }
  }, [paymentOpen, fetchPaymentMethods]);

  const openEdit = () => { setEditValues({ username: currentUser.username, email: currentUser.email, phone: currentUser.phone }); setEditOpen(true); };
  const onEditChange = (field, value) => setEditValues(v => ({ ...v, [field]: value }));
  const closeEdit = () => { setEditOpen(false); setSaveError(null); };

  const openPassword = () => { setPwValues({ currentPassword: '', newPassword: '', confirmPassword: '' }); setPwError(null); setPasswordOpen(true); };
  const onPwChange = (field, value) => setPwValues(v => ({ ...v, [field]: value }));

  const openPayment = () => { 
    setPmForm({ type:'card', cardNumber:'', name:'', expiry:'', bank:'' }); 
    setPmError(null); 
    setPaymentOpen(true); 
  };

  // --- Profile Edit Functions ---
  const onSave = async () => {
    setSaving(true);
    setSaveError(null);
    const { username, email, phone } = editValues;
    if (!username.trim()) { setSaveError('Username is required'); setSaving(false); return; }
    if (!email.trim()) { setSaveError('Email is required'); setSaving(false); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { setSaveError('Enter a valid email'); setSaving(false); return; }
    if (phone && !/^\d{10}$/.test(phone)) { setSaveError('Phone must be 10 digits'); setSaving(false); return; }
    try {
      if (email !== currentUser.email) {
        const { data: existing } = await api.get(`/users`, { params: { email } });
        if (Array.isArray(existing) && existing.length > 0 && existing[0].id !== currentUser.id) {
          setSaveError('Email already in use'); setSaving(false); return; }
      }
      const { success, message } = await updateUser(editValues);
      if (!success) { setSaveError(message || 'Failed to save changes.'); } else { closeEdit(); }
    } catch { setSaveError('Failed to save changes. Please try again.'); } finally { setSaving(false); }
  };

  // --- Password Change Functions ---
  const handlePasswordSave = async () => {
    setPwError(null);
    const { currentPassword, newPassword, confirmPassword } = pwValues;
    if (!currentPassword || !newPassword || !confirmPassword) { setPwError('All fields are required'); return; }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(newPassword)) { setPwError('Must be 8+ chars incl uppercase, lowercase, number & special char'); return; }
    if (newPassword !== confirmPassword) { setPwError('Passwords do not match'); return; }
    setPwSaving(true);
    const { success, message } = await changePassword({ currentPassword, newPassword });
    if (!success) { setPwError(message || 'Failed to change password'); setPwSaving(false); return; }
    setPwSaving(false); setPasswordOpen(false);
    setToast('Password changed successfully.');
    setTimeout(() => setToast(null), 3000);
  };

  // --- Payment Method Functions ---
  const formatCardNumber = (value) => {
    let digits = value.replace(/\D/g, '');
    digits = digits.slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  const detectBrand = (num) => { if(/^4/.test(num)) return 'Visa'; if(/^5[1-5]/.test(num)) return 'MasterCard'; if(/^6/.test(num)) return 'RuPay'; return 'Card'; };
  
  const addPaymentMethod = async () => {
    setPmError(null);
    // --- 1. Validation ---
    const digits = pmForm.cardNumber.replace(/\D/g,'');
    if (digits.length !== 16) { setPmError('Card number must be exactly 16 digits'); return; }
    if (!pmForm.name.trim()) { setPmError('Card holder name required'); return; }
    if (!/^[A-Za-z ]+$/.test(pmForm.name.trim())) { setPmError('Name must contain only letters'); return; }
    if (!pmForm.bank.trim()) { setPmError('Bank name required'); return; }
    if (!/^[A-Za-z ]+$/.test(pmForm.bank.trim())) { setPmError('Bank name must contain only letters'); return; }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(pmForm.expiry)) { setPmError('Expiry must be MM/YY with month 01-12'); return; }
    setPmSaving(true);
    try {
      const brand = detectBrand(digits);
      const newMethod = {
        userId: currentUser.id,
        type: 'card', brand, bank: pmForm.bank.trim(), account: digits, 
        expiry: pmForm.expiry, name: pmForm.name.trim(), 
      };
      await api.post(`/paymentMethods`, newMethod);
      setPmForm({ type: 'card', cardNumber: '', name: '', expiry: '', bank: ''});
      setShowAdd(false);
      await fetchPaymentMethods();
    } catch (error) {
      console.log("Failed to add payment method:", error);
      setPmError('Could not save the new payment method. Check console for details.');
    } finally {
      setPmSaving(false);
    }
  };

  const requestRemove = (m) => setConfirmRemove(m);
  
  const deletePaymentMethod = async () => { 
      if (!confirmRemove) return; 
      setPmSaving(true);
      try {
        await api.delete(`/paymentMethods/${confirmRemove.id}`, { params: { userId: currentUser.id } });
        setConfirmRemove(null);
        const { data: remainingMethods } = await api.get(`/paymentMethods`, { params: { userId: currentUser.id } });
        setPaymentMethods(remainingMethods);
      } catch (error) {
          console.error("Failed to delete payment method:", error);
          setPmError("Could not remove the payment method.");
      } finally {
          setPmSaving(false);
      }
    };
  
  const brandIcon = (m) => {
    const placeholderUrl = "https://placehold.co/48x32/ffffff/000000?text=";
    if(m.type==='upi') return `${placeholderUrl}UPI`;
    const b = m.brand?.toLowerCase();
    if(b?.includes('visa')) return `${placeholderUrl}Visa`;
    if(b?.includes('master')) return `${placeholderUrl}MC`;
    if(b?.includes('rupay')) return `${placeholderUrl}RuPay`;
    return `${placeholderUrl}Card`;
  };

  if (loading) return <div className="pt-28 text-center text-white">Loading Profile...</div>;
  if (!currentUser) return <div className="pt-28 text-center text-white">Please log in to view your profile.</div>;

  const attendedCount = pastTickets.length;
  const nextEvent = [...upcomingTickets].sort((a, b) => new Date(`${a.event.startDate}T${a.event.startTime || '00:00:00'}`) - new Date(`${b.event.startDate}T${b.event.startTime || '00:00:00'}`))[0];

  const primaryBtn = 'px-4 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-[#900433] transition';
  const secondaryBtn = 'px-4 py-2 rounded-lg text-sm font-semibold bg-primary hover:bg-[#4f25b0] transition';
  const cardBase = 'bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden';

  return (
    <div>
      <div className="absolute top-0 left-0 w-full z-20"><NavBar /></div>
      {/* Toast stays the same */}
      {toast && (
        <div className="fixed top-24 right-6 z-[70]">
          <div className="px-4 py-3 rounded-lg bg-green-600 text-white shadow-lg text-sm font-medium">{toast}</div>
        </div>
      )}
      <main className="max-w-6xl mx-auto pt-28 pb-16 px-4 text-white">
        <h1 className="text-3xl font-bold mb-10">My Account</h1>
        <div className="grid md:grid-cols-2 gap-8">
  
          <div className="flex flex-col gap-8">
            <div className={`${cardBase} flex flex-col sm:flex-row items-center sm:items-start gap-6`}>
              <Avatar name={currentUser.username} size="large" />
              <div className="text-center sm:text-left flex-1">
                <h2 className="text-2xl font-bold leading-tight">{currentUser.username}</h2>
                <p className="text-sm text-gray-300 mt-1">{currentUser.email}</p>
                <div className="flex justify-center sm:justify-start gap-8 mt-5">
                  <div className="flex flex-col items-center">
                    <p className="text-xl font-bold">{upcomingTickets.length}</p>
                    <p className="text-xs uppercase tracking-wide text-gray-400 mt-1">Upcoming</p>
                  </div>
                  <div className="flex flex-col items-center">
                    <p className="text-xl font-bold">{attendedCount}</p>
                    <p className="text-xs uppercase tracking-wide text-gray-400 mt-1">Attended</p>
                  </div>
                </div>
                <div className="flex gap-4 mt-6 justify-center sm:justify-start">
                  <button onClick={openEdit} className={secondaryBtn}>Edit Profile</button>
                  <button onClick={logout} className={primaryBtn}>Logout</button>
                </div>
              </div>
            </div>
            <div className={cardBase}>
              <h3 className="font-semibold text-lg mb-4">Account Settings</h3>
              <ul className="divide-y divide-white/10">
                <li className="py-3 flex items-center justify-between cursor-pointer hover:text-accent group" onClick={openPassword}><span className="text-sm">Change Password</span><span className="text-white/30 group-hover:text-accent">›</span></li>
                <li className="py-3 flex items-center justify-between cursor-pointer hover:text-accent group" onClick={openPayment}><span className="text-sm">Payment Methods</span><span className="text-white/30 group-hover:text-accent">›</span></li>
              </ul>
            </div>
          </div>
          {/* RIGHT COLUMN */}
          <div className="flex flex-col gap-8">
            <div className={cardBase}>
              <h3 className="font-semibold text-lg mb-4">Quick Access</h3>
              <p className="text-sm text-gray-300 mb-5">You have {upcomingTickets.length} upcoming event{upcomingTickets.length !== 1 && 's'} and {attendedCount} past event{attendedCount !== 1 && 's'}.</p>
              <button onClick={() => navigate('/tickets')} className="w-full py-3 rounded-lg bg-accent text-white font-semibold text-sm hover:bg-[#900433] transition">View All My Tickets</button>
            </div>
            <div className={cardBase}>
              <h3 className="font-semibold text-lg mb-4">Your next event</h3>
              {nextEvent ? (
                <>
                  <CountdownTimer targetDate={`${nextEvent.event.startDate}T${nextEvent.event.startTime || '00:00:00'}`} />
                  <button onClick={() => setSelectedTicket(nextEvent)} className="mt-4 w-full text-left flex items-center gap-4 p-3 rounded-xl bg-white/5 hover:bg-white/10 transition group">
                    <div className="h-14 w-14 rounded-xl overflow-hidden bg-white/10 flex items-center justify-center text-lg font-semibold">
                      {nextEvent.event.imageData ? <img src={nextEvent.event.imageData} alt={nextEvent.event.eventName} className="object-cover h-full w-full" /> : nextEvent.event.eventName.charAt(0)}
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold group-hover:text-accent text-sm md:text-base">{nextEvent.event.eventName || nextEvent.event.title}</p>
                      <p className="text-xs text-gray-300 mt-1">{formatDate(nextEvent.event.startDate)} · {formatTime(`${nextEvent.event.startDate}T${nextEvent.event.startTime}`)}</p>
                      <p className="text-xs text-gray-400 mt-1">{nextEvent.event.location}</p>
                    </div>
                    <span className="text-white/30 group-hover:text-accent">›</span>
                  </button>
                </>
              ) : (
                <div className="text-sm text-gray-400">No upcoming events. <button className="underline text-accent" onClick={() => navigate('/explore')}>Browse events</button></div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* --- MODALS --- */}
      {selectedTicket && <TicketModal ticket={selectedTicket} event={selectedTicket.event} onClose={() => setSelectedTicket(null)} />}

      <EditProfileModal
        open={editOpen}
        values={editValues}
        saving={saving}
        error={saveError}
        onChange={onEditChange}
        onClose={closeEdit}
        onSave={onSave}
      />

      <ChangePasswordModal
        open={passwordOpen}
        values={pwValues}
        error={pwError}
        saving={pwSaving}
        onChange={onPwChange}
        onClose={() => setPasswordOpen(false)}
        onSave={handlePasswordSave}
      />

      <PaymentMethodsModal
        open={paymentOpen}
        showAdd={showAdd}
        pmForm={pmForm}
        pmError={pmError}
        pmSaving={pmSaving}
        methods={paymentMethods}
        onToggleAdd={() => setShowAdd(s=>!s)}
        onClose={() => { setPaymentOpen(false); setShowAdd(false); }}
        onField={(field, value) => {
          if (field === 'cardNumber') value = formatCardNumber(value);
          if (field === 'name') value = value.replace(/[^A-Za-z ]/g,'')
          if (field === 'bank') value = value.replace(/[^A-Za-z ]/g,'')
          if (field === 'expiry') {
            let d=value.replace(/[^\d]/g,''); if(d.length>4) d=d.slice(0,4); let mm=d.slice(0,2); if(mm.length===2){ let m=parseInt(mm,10); if(m===0) mm='01'; else if(m>12) mm='12'; } let rest=d.slice(2); value = mm + (rest.length? ('/'+rest) : '');
          }
          setPmForm(f=>({...f, [field]: value }));
        }}
        onSave={addPaymentMethod}
        onRemove={requestRemove}
        brandIcon={brandIcon}
      />

      {confirmRemove && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm bg-[#2a0a4a] border border-white/10 rounded-xl p-6 text-white relative">
            <h3 className="text-lg font-semibold mb-3">Remove Payment Method</h3>
            <p className="text-sm text-white/70 mb-6">Are you sure you want to remove this {confirmRemove.type === 'card' ? `${confirmRemove.brand} card ending in ${confirmRemove.account}` : `UPI ID ${confirmRemove.upiId}`}?</p>
            <div className="flex justify-end gap-3">
              <button onClick={()=> setConfirmRemove(null)} className="px-3 py-1.5 text-xs rounded-md bg-white/10 hover:bg-white/15">Cancel</button>
              <button onClick={deletePaymentMethod} className="px-3 py-1.5 text-xs rounded-md bg-red-500/20 text-red-300 hover:bg-red-500/30">Remove</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;