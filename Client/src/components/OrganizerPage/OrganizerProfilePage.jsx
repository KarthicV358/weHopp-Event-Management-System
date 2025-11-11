import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ProfilePage/Avatar';
import { useNavigate } from 'react-router-dom';
import OrgNav from './OrgNav'; 
import { api } from '../../utils/api';
import CountdownTimer from '../ProfilePage/CountdownTimer';
import EditProfileModal from '../ProfilePage/modals/EditProfileModal';
import ChangePasswordModal from '../ProfilePage/modals/ChangePasswordModal';
import PaymentMethodsModal from '../ProfilePage/modals/PaymentMethodsModal';
import OverviewCard from './components/OverviewCard';
import NextEventCard from './components/NextEventCard';

const formatCurrency = (amount) => `₹${amount.toLocaleString('en-IN')}`;
const OrganizationProfilePage = () => {
  const { currentUser, updateUser, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({ revenue: 0, ticketsSold: 0, eventCount: 0 });
  const [nextEvent, setNextEvent] = useState(null);
 
  const [isEditModalOpen, setEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setPasswordModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ username: '', email: '', phone: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordError, setPasswordError] = useState('');
  const [toast, setToast] = useState(null);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [pmForm, setPmForm] = useState({ type: 'card', cardNumber: '', name: '', expiry: '', bank: '' });
  const [pmError, setPmError] = useState(null);
  const [pmSaving, setPmSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);

  const [editSaving, setEditSaving] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
        if (currentUser) {
            const fetchOrganizerData = async () => {
                try {
                    const response = await api.get(`/events?organizerId=${currentUser.id}`);
                    const organizerEvents = Array.isArray(response.data) ? response.data : [];

                    const activeEvents = organizerEvents.filter(event => event.status !== 'CANCELLED');
                    
                    const totalRevenue = activeEvents.reduce((sum, event) => sum + (event.ticketsSold || 0) * (event.ticketPrice || 0), 0);
                    const totalTicketsSold = activeEvents.reduce((sum, event) => sum + (event.ticketsSold || 0), 0);
                    
                    setStats({ revenue: totalRevenue, ticketsSold: totalTicketsSold, eventCount: activeEvents.length });
                    
                    const now = new Date();
                    const getStartDT = (e) => new Date(`${e.startDate}T${e.startTime || '00:00:00'}`);
                    const getEndDT = (e) => e?.endDate
                        ? new Date(`${e.endDate}T${e.endTime || '23:59:59'}`)
                        : new Date(`${e.startDate}T${e.endTime || '23:59:59'}`);

                    const upcomingEvents = activeEvents
                        .filter(e => getEndDT(e) >= now)
                        .sort((a,b) => getStartDT(a) - getStartDT(b));
                    
                    if (upcomingEvents.length > 0) setNextEvent(upcomingEvents[0]);
                } catch (error) {
                    console.error("Failed to fetch organizer events", error);
                }
            };
            fetchOrganizerData();
        }
    }, [currentUser]);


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


  const formatCardNumber = (value) => {
    // Remove all non-digits
    let digits = value.replace(/\D/g, '');
    // Limit to 16 digits
    digits = digits.slice(0, 16);
    // Format as 4-4-4-4
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  const openPayment = () => { 
    setPmForm({ type:'card', cardNumber:'', name:'', expiry:'', bank:'' }); 
    setPmError(null); 
    setPaymentOpen(true); 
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
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(pmForm.expiry)) { setPmError('Expiry must be MM/YY with month 01-12'); return; }
    console.log("Validation passed.");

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
 
  const handleLogout = () => {
    logout();
    navigate('/');
  };
 
  const openEditModal = () => {
    setProfileForm({
        username: currentUser.username || '',
        email: currentUser.email || '',
        phone: currentUser.phone || ''
    });
    setEditModalOpen(true);
  }
 
  const openPasswordModal = () => {
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordError('');
      setPasswordModalOpen(true);
  }
 
  const onProfileChange = (field, value) => setProfileForm(f => ({ ...f, [field]: value }));
  const onPasswordChange = (field, value) => setPasswordForm(f => ({ ...f, [field]: value }));

  const handleProfileSave = async () => {
    setProfileError(null);
    setEditSaving(true);
    const { username, email, phone } = profileForm;
    if (!username.trim()) { setProfileError('Username is required'); setEditSaving(false); return; }
    if (!email.trim()) { setProfileError('Email is required'); setEditSaving(false); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { setProfileError('Enter a valid email'); setEditSaving(false); return; }
    if (phone && !/^\d{10}$/.test(phone)) { setProfileError('Phone must be 10 digits'); setEditSaving(false); return; }
    try {
      if (email !== (currentUser?.email || '')) {
        const { data: existing } = await api.get(`/users`, { params: { email } });
        if (Array.isArray(existing) && existing.length > 0 && existing[0].id !== currentUser.id) {
          setProfileError('Email already in use'); setEditSaving(false); return;
        }
      }
      const { success, message } = await updateUser(profileForm);
      if (!success) {
        setProfileError(message || 'Failed to save changes.');
      } else {
        setEditModalOpen(false);
      }
    } catch (e) {
      console.error('Failed to save profile', e);
      setProfileError('Failed to save changes. Please try again.');
    } finally {
      setEditSaving(false);
    }
  };

  const handlePasswordSave = async () => {
    setPasswordError('');
    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!currentPassword || !newPassword || !confirmPassword) { setPasswordError('All fields are required'); return; }
    if (!passwordRegex.test(newPassword)) { setPasswordError('Password must be 8+ characters and include uppercase, lowercase, a number, and a symbol.'); return; }
    if (newPassword !== confirmPassword) { setPasswordError('New passwords do not match.'); return; }
    setPwSaving(true);
    const { success, message } = await changePassword({ currentPassword, newPassword });
    if (success) {
      setPasswordModalOpen(false);
      setToast('Password changed successfully.');
      setTimeout(() => setToast(null), 3000);
    } else {
      setPasswordError(message || 'An error occurred.');
    }
    setPwSaving(false);
  };
 
  const formatNextEvent = (e) => e ? ({
    ...e,
    dateText: `${new Date(e.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${e.startTime || ''}`
  }) : null;

  const formattedNext = formatNextEvent(nextEvent);
 
  if (!currentUser) {
    return <div className="text-center pt-40">Loading or not logged in...</div>;
  }
 
  return (
    <>
      <div className="absolute top-0 left-0 w-full z-20">
        <OrgNav />
      </div>
      {/* Success Toast */}
      {toast && (
        <div className="fixed top-24 right-6 z-[70]">
          <div className="px-4 py-3 rounded-lg bg-green-600 text-white shadow-lg text-sm font-medium">
            {toast}
          </div>
        </div>
      )}
 
      <main className="max-w-6xl mx-auto pt-28 pb-16 px-4 text-white">
        <h1 className="text-3xl font-bold mb-10">My Organizer Account</h1>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 flex flex-col gap-8">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden flex flex-col items-center text-center">
              <Avatar name={currentUser.username} size="large" />
              <h2 className="text-2xl font-bold leading-tight mt-4">{currentUser.username}</h2>
              <p className="text-sm text-gray-300 mt-1">{currentUser.email}</p>
              <div className="flex justify-center gap-8 mt-5 w-full">
                <div className="flex flex-col items-center"><p className="text-xl font-bold">{stats.eventCount}</p><p className="text-xs uppercase tracking-wide text-gray-400 mt-1">Events</p></div>
                <div className="flex flex-col items-center"><p className="text-xl font-bold">{stats.ticketsSold.toLocaleString('en-IN')}</p><p className="text-xs uppercase tracking-wide text-gray-400 mt-1">Sold</p></div>
              </div>
              <div className="flex gap-4 mt-6 w-full">
                <button onClick={openEditModal} className="w-1/2 px-4 py-2 rounded-lg text-sm font-semibold bg-primary hover:bg-[#4f25b0] transition">Edit Profile</button>
                <button onClick={handleLogout} className="w-1/2 px-4 py-2 rounded-lg text-sm font-semibold bg-accent hover:bg-[#900433] transition">Logout</button>
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
              <h3 className="font-semibold text-lg mb-4">Account Settings</h3>
              <ul className="divide-y divide-white/10">
                <li onClick={openPayment} className="py-3 flex items-center justify-between cursor-pointer hover:text-accent group"><span className="text-sm">Payout Bank Details</span><span className="text-white/30 group-hover:text-accent">›</span></li>
                <li onClick={openPasswordModal} className="py-3 flex items-center justify-between cursor-pointer hover:text-accent group"><span className="text-sm">Change Password</span><span className="text-white/30 group-hover:text-accent">›</span></li>
              </ul>
            </div>
          </div>
          <div className="lg:col-span-2 flex flex-col gap-8">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
              <h3 className="font-semibold text-lg mb-4">Performance Overview</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OverviewCard title="Total Revenue" value={formatCurrency(stats.revenue)} />
              </div>
              <button onClick={() => navigate('/organizer')} className="w-full mt-4 py-3 rounded-lg bg-accent text-white font-semibold text-sm hover:bg-[#900433] transition">View All Events</button>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
              <h3 className="font-semibold text-lg mb-4">Next Upcoming Event</h3>
              {formattedNext ? (
                <>
                  <CountdownTimer targetDate={`${nextEvent.startDate}T${nextEvent.startTime || '00:00:00'}`} />
                  <NextEventCard event={formattedNext} onClick={() => navigate(`/organizer/event/${nextEvent.id}/analytics`)} />
                </>
              ) : (
                <NextEventCard event={null} />
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Replace inline Edit Profile modal with shared component */}
      <EditProfileModal
        open={isEditModalOpen}
        values={profileForm}
        saving={editSaving}
        error={profileError}
        onChange={onProfileChange}
        onClose={() => setEditModalOpen(false)}
        onSave={handleProfileSave}
      />

      {/* Replace inline Change Password modal with shared component */}
      <ChangePasswordModal
        open={isPasswordModalOpen}
        values={passwordForm}
        error={passwordError}
        saving={pwSaving}
        onChange={onPasswordChange}
        onClose={() => setPasswordModalOpen(false)}
        onSave={handlePasswordSave}
      />

      {/* Replace inline Payment Methods modal with shared component */}
      <PaymentMethodsModal
        open={paymentOpen}
        showAdd={showAdd}
        pmForm={pmForm}
        pmError={pmError}
        pmSaving={pmSaving}
        methods={paymentMethods}
        onToggleAdd={() => setShowAdd(s => !s)}
        onClose={() => { setPaymentOpen(false); setShowAdd(false); }}
        onField={(field, value) => {
          if (field === 'cardNumber') value = formatCardNumber(value);
          if (field === 'name') value = value.replace(/[^A-Za-z ]/g,'');
          if (field === 'bank') value = value.replace(/[^A-Za-z ]/g,'');
          if (field === 'expiry') {
            let d = value.replace(/[^\d]/g,'');
            if (d.length > 4) d = d.slice(0,4);
            let mm = d.slice(0,2);
            if (mm.length === 2) { const m = parseInt(mm,10); if (m === 0) mm = '01'; else if (m > 12) mm = '12'; }
            const rest = d.slice(2);
            value = mm + (rest.length ? ('/' + rest) : '');
          }
          setPmForm(f => ({ ...f, [field]: value }));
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
    </>
  );
};

export default OrganizationProfilePage;
