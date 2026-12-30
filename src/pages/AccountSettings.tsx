import React, { useState, useEffect } from 'react';
import { digitsMax, isPhone10 } from '../lib/inputRules';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Send,
  MapPin,
  Mail,
  Phone,
  User,
  Building2,
  Users2,
  ChevronDown,
  AlertCircle,
  LogOut,
  Check,
  Sparkles,
  ShieldCheck,
  Zap,
  Settings2,
  FileText,
  Clock,
  Eye,
  Lock,
  Layers,
  Upload,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn, apiErrorMessage } from '../lib/utils';
import { FormSection, RefinedField } from '../components/RefinedForm';
import { LocationPicker } from '../components/LocationPicker';
import ClubVenueMedia from '../components/ClubVenueMedia';

import { API_BASE } from '../lib/apiConfig';
const EMPTY_FORM_DATA = {
  venueName: '',
  city: '',
  address: '',
  latitude: '',
  longitude: '',
  email: '',
  phone: '',
  contactPerson: '',
  venueType: '',
  capacity: '',
  description: '',
  managerContact: ''
};

export default function AccountSettings() {
  const navigate = useNavigate();
  const routeLocation = useLocation();

  // FIXED: the "View All" button on the Venue Gallery (ClubAdminProfile)
  // navigated here with a #venue-media-links hash, but nothing on this
  // page ever acted on it — React Router doesn't reliably auto-scroll to
  // a hash target the way a plain anchor link would, so the user just
  // landed at the top of this page (visually, the Contact Details
  // section, since nothing scrolled past it).
  useEffect(() => {
    if (routeLocation.hash === '#venue-media-links') {
      const el = document.getElementById('venue-media-links');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [routeLocation.hash]);
  const { logout, token, user } = useAuth();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showApprovalDialog, setShowApprovalDialog] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [location, setLocation] = React.useState({ address: '', latitude: '', longitude: '' });
  const [saveError, setSaveError] = useState('');

  // Form State
  const [initialFormData, setInitialFormData] = useState(EMPTY_FORM_DATA);
  const [formData, setFormData] = useState(EMPTY_FORM_DATA);

  const { data: clubs } = useQuery({
    queryKey: ['clubs-account-settings'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/vendor/get_all_vendors`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load club');
      const json = await res.json();
      return json.data ?? [];
    },
    enabled: Boolean(token)
  });

  const myVendor = Array.isArray(clubs) ? clubs.find((item: any) => (item._id || item.id) === user?.vendorId || item.name === user?.organisation) : null;

  // FIXED (Final Admin Update, Points 2C/2D): Manager Contact Number
  // lived on the Venue document (ClubVenueMedia.tsx), under "Venue
  // Media & Links" — moved here, under Display Details, next to
  // Manager Name. Still saved to the same Venue field (contact_number),
  // since other parts of the app may read it from there.
  const { data: venues } = useQuery({
    queryKey: ['venues-account-settings'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/venue/get_all_venues`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      return json.data ?? [];
    },
    enabled: Boolean(token)
  });
  const myVenue = (Array.isArray(venues) ? venues : []).find((v: any) => {
    const vid = typeof v.vendor_id === 'object' ? v.vendor_id?._id : v.vendor_id;
    return String(vid) === String(myVendor?._id || myVendor?.id);
  }) || null;

  useEffect(() => {
    const club = myVendor;
    if (!club) return;
    const next = {
      venueName: club.name || '',
      // Same fix as elsewhere: city comes back as a populated
      // {_id, city_name} object. Store the _id (what the dropdown below
      // and the backend both need), not the display name.
      city: (typeof club.city === 'object' ? club.city?._id : club.city) || '',
      address: club.address || '',
      email: club.email || user?.email || '',
      phone: club.phone_number || '',
      contactPerson: club.contact_person || user?.name || '',
      venueType: club.vendor_type || '',
      capacity: club.capacity ? String(club.capacity) : '',
      description: club.description || '',
      latitude:    club.latitude  != null ? String(club.latitude)  : '',
      longitude:   club.longitude != null ? String(club.longitude) : '',
      managerContact: myVenue?.contact_number || '',
    };
    setInitialFormData(next);
    setFormData(next);
    setLocation({ address: club.address || '', latitude: club.latitude ? String(club.latitude) : '', longitude: club.longitude ? String(club.longitude) : '' });
  // FIXED (Final Update 2, Club Admin Point D): managerContact reads
  // myVenue, which comes from a separate venues query — not included
  // here, so if venues resolved after this effect's first run (a race
  // between two independent queries, happening on essentially every
  // fresh page load), managerContact stayed permanently blank even
  // though the real value had already arrived.
  }, [clubs, user, venues]);

  const queryClient = useQueryClient();

  // Real cities list — the City field below was a free-text input, which
  // would have sent a plain string ("Mumbai") to a field that's actually a
  // City ObjectId reference on the backend, corrupting it on save.
  const { data: cities } = useQuery({
    queryKey: ['cities-account-settings'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/city/get_all_cities`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      return json.data ?? [];
    },
  });

  // Was completely fake — Box 2's "Save" just flashed a success message for
  // 3 seconds without ever contacting the backend, and Box 1's "Submit for
  // Review" button didn't submit anything at all — it just logged the
  // admin out. Both now genuinely persist via the real vendor update
  // endpoint. capacity/description/contact_person didn't even have a
  // field to save into before — added to the Vendor schema so this isn't
  // just a UI that pretends to work.
  const updateVendorMutation = useMutation({
    mutationFn: async (fields: Record<string, any>) => {
      if (!myVendor?._id) throw new Error('No venue found for your account');
      const body = new FormData();
      Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null) body.append(k, String(v)); });
      const res = await fetch(`${API_BASE}/vendor/update_vendor/${myVendor._id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to save changes'));
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clubs-account-settings'] });
    },
  });

  // FIXED (Final Admin Update, Points 2C/2D): see the venues query
  // above — Manager Contact Number lives on the Venue, so it needs its
  // own update call (ClubVenueMedia's own endpoint), not the Vendor one.
  const updateVenueContactMutation = useMutation({
    mutationFn: async (contact_number: string) => {
      if (!myVenue?._id) throw new Error('No venue found for your account');
      const body = new FormData();
      body.append('contact_number', contact_number);
      const res = await fetch(`${API_BASE}/venue/update_venue/${myVenue._id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to save manager contact'));
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues-account-settings'] });
    },
  });

  // FIXED (Final Admin Update, Point 2E): no way at all to change
  // password from this page — same gap, same fix, as the Event
  // Organizer side (PUT /admin/auth/change-password already existed).
  const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const changePasswordMutation = useMutation({
    mutationFn: async ({ oldPassword, newPassword }: { oldPassword: string; newPassword: string }) => {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to change password'));
      }
      return json;
    },
  });
  const handleChangePassword = async () => {
    setPasswordError('');
    if (passwordForm.newPassword.length < 6) { setPasswordError('New password must be at least 6 characters'); return; }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) { setPasswordError('Passwords do not match'); return; }
    try {
      await changePasswordMutation.mutateAsync({ oldPassword: passwordForm.oldPassword, newPassword: passwordForm.newPassword });
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password');
    }
  };

  // Check for changes in Box 1 (Venue Details)
  const hasBox1Changes =
    formData.venueName  !== initialFormData.venueName  ||
    formData.venueType  !== initialFormData.venueType  ||
    formData.phone      !== initialFormData.phone      ||
    formData.email      !== initialFormData.email      ||
    formData.city       !== initialFormData.city       ||
    formData.address    !== initialFormData.address    ||
    formData.latitude   !== initialFormData.latitude   ||
    formData.longitude  !== initialFormData.longitude;

  // Check for changes in Box 2 (Specifications)
  const hasBox2Changes =
    formData.contactPerson !== initialFormData.contactPerson ||
    formData.capacity !== initialFormData.capacity ||
    formData.description !== initialFormData.description ||
    formData.managerContact !== initialFormData.managerContact;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.name === 'phone' ? digitsMax(e.target.value) : e.target.value;
    setFormData(prev => ({ ...prev, [e.target.name]: value }));
    if (isSaved) setIsSaved(false);
  };

  const handleCancelClick = () => {
    if (hasBox1Changes) {
      setShowCancelDialog(true);
    } else {
      navigate('/');
    }
  };

  const handleDiscardBox2 = () => {
    // FIX: previously showed the cancel dialog which navigated to '/',
    // discarding ALL changes and exiting the page. Box 2 "Discard" should
    // only reset Box 2's three fields, not navigate anywhere.
    if (hasBox2Changes) {
      setFormData((prev) => ({
        ...prev,
        contactPerson: initialFormData.contactPerson,
        capacity:      initialFormData.capacity,
        description:   initialFormData.description,
      }));
    }
  };

  // FIXED: was purely local — flashed a "Saved!" message for 3 seconds
  // without ever contacting the backend, so nothing typed here actually
  // persisted.
  const handleSaveBox2 = async () => {
    try {
      await updateVendorMutation.mutateAsync({
        contact_person: formData.contactPerson,
        capacity: formData.capacity,
        description: formData.description,
      });
      // FIXED (Final Admin Update, Points 2C/2D): Manager Contact Number
      // lives on the Venue, not the Vendor — separate save call.
      if (formData.managerContact !== initialFormData.managerContact) {
        await updateVenueContactMutation.mutateAsync(formData.managerContact);
      }
      setInitialFormData((prev: any) => ({ ...prev, contactPerson: formData.contactPerson, capacity: formData.capacity, description: formData.description, managerContact: formData.managerContact }));
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save changes');
    }
  };

  const handleSendApprovalClick = () => {
    if (hasBox1Changes) {
      setShowApprovalDialog(true);
    }
  };

  // FIXED: the dialog's "Submit for Review" button previously didn't submit
  // anything at all — it just logged the admin out, silently discarding
  // whatever they'd typed. Now genuinely saves the changed fields.
  const handleConfirmSubmitForReview = async () => {
    if (formData.phone && !isPhone10(formData.phone)) { alert('Enter a valid 10-digit phone number'); return; }
    try {
      await updateVendorMutation.mutateAsync({
        name: formData.venueName,
        vendor_type: formData.venueType,
        phone_number: formData.phone,
        email: formData.email,
        city: formData.city,
        address: location.address || formData.address,
        latitude: location.latitude,
        longitude: location.longitude,
      });
      setInitialFormData((prev: any) => ({
        ...prev,
        venueName:  formData.venueName,
        venueType:  formData.venueType,
        phone:      formData.phone,
        email:      formData.email,
        city:       formData.city,
        address:    formData.address,
        latitude:   formData.latitude,
        longitude:  formData.longitude,
      }));
      setShowApprovalDialog(false);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save changes');
    }
  };

  return (
    <div className="space-y-16 animate-in fade-in slide-in-from-bottom-4 duration-1000 pb-32">
      {saveError && (
        <div className="fixed bottom-6 right-6 z-[300] bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold px-5 py-3 rounded-2xl flex items-center gap-3 shadow-2xl">
          <span>&#9888;</span> {saveError}
          <button onClick={() => setSaveError("")} className="ml-2 text-red-400/60 hover:text-red-400">&#10005;</button>
        </div>
      )}
      {/* Header Enhancement */}
      <div className="relative flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pb-8">
        <div className="space-y-4 relative z-10">
          <div className="flex items-center gap-3 text-primary">
            <Settings2 className="w-5 h-5 animate-spin-slow" />
            <span className="text-[10px] font-black uppercase tracking-[0.4em]">Venue Profile</span>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">
              Your <span className="text-primary neon-text">Profile</span>
            </h1>
            {/* Reaching this page at all confirms the venue is already
                approved — the approval gate in App.tsx routes anyone not
                yet verified to /pending-approval instead. */}
            <span className="px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5" /> Approved
            </span>
          </div>
          <p className="text-white/40 font-medium text-lg max-w-2xl leading-relaxed">
            Update your venue details and public information.
          </p>
        </div>

        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] -mr-32 -mt-32 pointer-events-none" />
      </div>

      {/* Main Grid Layout for Boxes */}
      <div className="space-y-12">
        {/* Box 1: Account Details */}
        <div className="glass-card rounded-[48px] border border-white/5 p-10 lg:p-16 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary/5 rounded-full blur-[100px] -mr-48 -mt-48 pointer-events-none opacity-50" />

          <div className="relative z-10 space-y-16">
            <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-8 border-b border-white/5 pb-10">
              <div className="space-y-4 max-w-3xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight">Business Details</h2>
                </div>
                <p className="text-sm text-white/40 leading-relaxed font-medium">
                  <strong className="text-primary/60 uppercase tracking-widest text-[10px] block mb-1">Needs Verification:</strong>
                  Some details need verification. Changes to these fields will be reviewed by our team.
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <button
                  onClick={handleCancelClick}
                  className="px-8 py-4 rounded-[20px] bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-[0.2em] text-white/40 hover:text-white hover:bg-white/10 transition-all flex items-center gap-3 active:scale-95"
                >
                  <X className="w-4 h-4" />
                  Cancel
                </button>
                <button
                  onClick={handleSendApprovalClick}
                  disabled={!hasBox1Changes}
                  className={cn(
                    "px-10 py-5 rounded-[20px] text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-2xl flex items-center gap-3 active:scale-95",
                    hasBox1Changes
                      ? "bg-primary text-white hover:bg-primary/90 shadow-primary/30"
                      : "bg-white/5 text-white/10 cursor-not-allowed border border-white/5"
                  )}
                >
                  <Zap className={cn("w-4 h-4 fill-current", hasBox1Changes && "animate-pulse")} />
                  Submit for Review
                </button>
              </div>
            </div>

            <div className="space-y-16">
              <FormSection title="Location & Appearance" icon={<Layers className="w-4 h-4" />}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <div className="space-y-10">
                    <RefinedField
                      label="Venue Name"
                      name="venueName"
                      value={formData.venueName}
                      onChange={handleChange}
                      placeholder="Venue Name"
                      icon={<Building2 className="w-4 h-4" />}
                    />

                    <div className="space-y-4 group/field">
                      <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Account Type</label>
                      <div className="relative">
                        <select
                          name="venueType"
                          value={formData.venueType}
                          onChange={handleChange}
                          className="w-full bg-[#09090B] border border-white/10 rounded-[24px] px-8 py-5 text-white hover:border-white/20 focus:border-primary/50 focus:outline-none transition-all appearance-none text-sm font-medium"
                        >
                          {/* FIXED: was populated from a Category list
                              (nightclub/lounge/etc.) that has nothing to do
                              with what this field actually saves to —
                              `vendor_type` is a strict owner/event_organizer
                              enum on the backend, and a Category id would
                              have failed validation outright on save. */}
                          <option value="owner">Owner</option>
                          <option value="event_organizer">Event Organizer</option>
                        </select>
                        <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 pointer-events-none group-focus-within/field:rotate-180 transition-transform" />
                      </div>
                    </div>

                    <div className="space-y-4 group/field">
                      <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">City</label>
                      <div className="relative">
                        <MapPin className="absolute left-6 top-1/2 -translate-y-1/2 text-white/20 w-4 h-4 z-10" />
                        <select
                          name="city"
                          value={formData.city}
                          onChange={handleChange}
                          className="w-full bg-[#09090B] border border-white/10 rounded-[24px] pl-14 pr-8 py-5 text-white hover:border-white/20 focus:border-primary/50 focus:outline-none transition-all appearance-none text-sm font-medium"
                        >
                          <option value="">Select city...</option>
                          {(Array.isArray(cities) ? cities : []).slice().sort((a: any, b: any) => (a.city_name || '').localeCompare(b.city_name || '')).map((c: any) => (
                            <option key={c._id} value={c._id}>{c.city_name}</option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1 text-center block">Exact Location</label>
                    <LocationPicker
                      value={{ address: formData.address, latitude: formData.latitude, longitude: formData.longitude }}
                      onChange={(loc: any) => {
                        // FIXED: this only ever updated formData, but
                        // handleConfirmSubmitForReview's save payload reads
                        // from the separate `location` state instead —
                        // that state was only ever set once, from the
                        // club's existing saved address at initial load,
                        // so picking a new place here never reached the
                        // actual save call. It silently sent the old
                        // address/coordinates back to the server every
                        // time, overwriting nothing and looking like the
                        // change was discarded.
                        const next = {
                          address: loc.address || formData.address,
                          latitude: loc.latitude != null ? String(loc.latitude) : '',
                          longitude: loc.longitude != null ? String(loc.longitude) : '',
                        };
                        setFormData(prev => ({ ...prev, ...next }));
                        setLocation(next);
                        if (isSaved) setIsSaved(false);
                      }}
                      placeholder="Search address or place..."
                    />
                  </div>
                </div>
              </FormSection>

              <FormSection title="Contact Details" icon={<Clock className="w-4 h-4" />}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                  <div className="col-span-1 md:col-span-2 lg:col-span-1">
                    <RefinedField
                      label="Phone Number"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91..."
                      icon={<Phone className="w-4 h-4" />}
                    />
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <RefinedField
                      label="Email Address"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="email@example.com"
                      icon={<Mail className="w-4 h-4" />}
                    />
                  </div>
                  <div className="col-span-1 md:col-span-3">
                    <div className="space-y-4 group/field">
                      <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Full Address</label>
                      <textarea
                        name="address"
                        value={formData.address}
                        onChange={handleChange}
                        rows={4}
                        className="w-full bg-[#09090B] border border-white/5 rounded-[32px] px-8 py-6 text-white hover:border-white/10 focus:border-primary/50 focus:outline-none transition-all placeholder:text-white/10 resize-none text-sm font-medium"
                        placeholder="Physical Location..."
                      />
                    </div>
                  </div>
                </div>
              </FormSection>
            </div>
          </div>
        </div>

        {/* Box 2: Public Profile */}
        <div className="glass-card rounded-[48px] border border-white/5 p-10 lg:p-16 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px] -mr-48 -mt-48 pointer-events-none opacity-50" />

          <div className="relative z-10 space-y-16">
            <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-8 border-b border-white/5 pb-10">
              <div className="space-y-4 max-w-3xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                    <Eye className="w-5 h-5" />
                  </div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight">Display Details</h2>
                </div>
                <p className="text-sm text-white/40 leading-relaxed font-medium">
                  <strong className="text-blue-400/60 uppercase tracking-widest text-[10px] block mb-1">Live Profile:</strong>
                  Changes here will update instantly on your public profile.
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <button
                  onClick={handleDiscardBox2}
                  disabled={!hasBox2Changes}
                  className={cn(
                    "px-8 py-4 rounded-[20px] text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center gap-3 active:scale-95",
                    hasBox2Changes
                      ? "bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10"
                      : "bg-white/5 border border-white/5 text-white/10 cursor-not-allowed"
                  )}
                >
                  <X className="w-4 h-4" />
                  Discard Changes
                </button>
                <button
                  onClick={handleSaveBox2}
                  disabled={!hasBox2Changes}
                  className={cn(
                    "px-10 py-5 rounded-[20px] text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-2xl flex items-center gap-3 min-w-[150px] justify-center active:scale-95",
                    isSaved
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-emerald-500/10"
                      : hasBox2Changes
                        ? "bg-white text-black hover:bg-white/90 shadow-white/10"
                        : "bg-white/5 text-white/10 border border-white/5 cursor-not-allowed shadow-none"
                  )}
                >
                  {isSaved ? (
                    <>
                      <Check className="w-4 h-4 animate-bounce" />
                      Published
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Update Profile
                    </>
                  )}
                </button>
              </div>
            </div>

            <FormSection title="Business Information" icon={<Lock className="w-4 h-4" />}>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div className="space-y-10">
                  <RefinedField
                    label="Manager Name"
                    name="contactPerson"
                    value={formData.contactPerson}
                    onChange={handleChange}
                    placeholder="Primary Contact"
                    icon={<User className="w-4 h-4" />}
                  />
                  {/* FIXED (Final Admin Update, Points 2C/2D): moved here
                      from "Venue Media & Links" (ClubVenueMedia.tsx) — now
                      sits next to Manager Name, under Display Details. */}
                  <RefinedField
                    label="Manager Contact Number"
                    name="managerContact"
                    value={formData.managerContact}
                    onChange={(e: any) => setFormData(prev => ({ ...prev, managerContact: digitsMax(e.target.value) }))}
                    placeholder="10-digit mobile"
                    icon={<Phone className="w-4 h-4" />}
                  />
                  <RefinedField
                    label="Guest Capacity"
                    name="capacity"
                    type="number"
                    value={formData.capacity}
                    onChange={handleChange}
                    placeholder="e.g. 500"
                    icon={<Users2 className="w-4 h-4" />}
                  />
                </div>

                <div className="space-y-4 group/field">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Venue Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={8}
                    className="w-full bg-[#09090B] border border-white/5 rounded-[32px] px-8 py-6 text-white hover:border-white/10 focus:border-primary/50 focus:outline-none transition-all placeholder:text-white/10 resize-none text-sm font-medium leading-relaxed"
                    placeholder="Tell us about your venue..."
                  />
                </div>
              </div>
            </FormSection>
          </div>
        </div>
      </div>
      <div id="venue-media-links">
        <ClubVenueMedia />
      </div>


      {/* Dialogs - Modular UI */}
      <AnimatePresence>
        {/* Discard Confirmation Overlay */}
        {showCancelDialog && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 sm:p-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCancelDialog(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="relative w-full max-w-lg glass-card border border-white/10 rounded-[48px] p-12 shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden"
            >
              <div className="flex flex-col items-center text-center space-y-10 relative z-10">
                <div className="w-24 h-24 rounded-[32px] bg-white/5 border border-white/10 flex items-center justify-center shadow-inner">
                  <AlertCircle className="w-12 h-12 text-white/20 animate-pulse" />
                </div>
                <div className="space-y-4">
                  <h3 className="text-3xl font-black text-white uppercase tracking-tight">Discard Changes?</h3>
                  <p className="text-white/40 text-base leading-relaxed max-w-sm mx-auto font-medium">
                    Are you sure you want to discard your changes? This action cannot be undone.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row w-full gap-4">
                  <button
                    onClick={() => navigate('/')}
                    className="flex-1 py-5 rounded-[24px] bg-white text-black text-[11px] font-black uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-2xl"
                  >
                    Discard
                  </button>
                  <button
                    onClick={() => setShowCancelDialog(false)}
                    className="flex-1 py-5 rounded-[24px] border border-white/10 text-white/40 text-[11px] font-black uppercase tracking-[0.2em] hover:text-white hover:bg-white/5 transition-all"
                  >
                    Keep Editing
                  </button>
                </div>
              </div>
              <div className="absolute -top-32 -right-32 w-64 h-64 bg-white/5 rounded-full blur-[80px] pointer-events-none" />
            </motion.div>
          </div>
        )}

        {/* Review Confirmation Overlay */}
        {showApprovalDialog && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 sm:p-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowApprovalDialog(false)}
              className="absolute inset-0 bg-[#050505]/95 backdrop-blur-xl"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="relative w-full max-w-2xl glass-card border border-primary/20 rounded-[56px] p-16 shadow-[0_50px_150px_rgba(255,45,154,0.2)] overflow-hidden"
            >
              <div className="flex flex-col items-center text-center space-y-12 relative z-10">
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/20 rounded-full blur-[40px] animate-pulse" />
                  <div className="w-28 h-28 rounded-[40px] bg-primary/10 border-2 border-primary/40 flex items-center justify-center relative shadow-3xl">
                    <Send className="w-14 h-14 text-primary neon-text" />
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-4xl font-black text-white uppercase tracking-tighter shadow-primary/20 leading-none">
                    Save <span className="text-primary">Business Details?</span>
                  </h3>
                  <div className="p-8 rounded-[32px] bg-primary/5 border border-primary/10 space-y-4">
                    <p className="text-white/60 text-lg leading-relaxed font-medium">
                      These changes will be saved to your venue's public profile right away.
                    </p>
                    <div className="flex items-center justify-center gap-3 text-emerald-400/80">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]">No re-approval needed</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row w-full gap-6">
                  <button
                    onClick={handleConfirmSubmitForReview}
                    disabled={updateVendorMutation.isPending}
                    className="flex-[2] py-6 rounded-[28px] bg-primary text-white text-[12px] font-black uppercase tracking-[0.3em] hover:scale-[1.03] active:scale-95 transition-all shadow-[0_20px_60px_rgba(255,45,154,0.4)] flex items-center justify-center gap-4 group disabled:opacity-50"
                  >
                    {updateVendorMutation.isPending ? 'Saving...' : 'Save Changes'}
                    <Send className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    onClick={() => setShowApprovalDialog(false)}
                    className="flex-1 py-6 rounded-[28px] border border-white/10 text-white/30 text-[12px] font-black uppercase tracking-[0.2em] hover:text-white hover:bg-white/10 transition-all font-mono"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] -mr-32 -mt-32 pointer-events-none" />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Security: Change Password */}
      <div className="glass-card p-10 rounded-[48px] relative overflow-hidden">
        <div className="flex items-center gap-3 mb-8">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h2 className="text-2xl font-black text-white tracking-tight uppercase">Change Password</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest pl-1">Current Password</label>
            <input
              type="password"
              value={passwordForm.oldPassword}
              onChange={(e) => setPasswordForm(prev => ({ ...prev, oldPassword: e.target.value }))}
              className="w-full bg-[#09090B] border border-white/10 rounded-2xl px-5 py-4 text-white hover:border-white/20 focus:border-primary/50 focus:outline-none transition-all text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest pl-1">New Password</label>
            <input
              type="password"
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
              className="w-full bg-[#09090B] border border-white/10 rounded-2xl px-5 py-4 text-white hover:border-white/20 focus:border-primary/50 focus:outline-none transition-all text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest pl-1">Confirm New Password</label>
            <input
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
              className="w-full bg-[#09090B] border border-white/10 rounded-2xl px-5 py-4 text-white hover:border-white/20 focus:border-primary/50 focus:outline-none transition-all text-sm"
            />
          </div>
        </div>
        {passwordError && (
          <p className="text-red-400 text-xs font-bold mt-4">{passwordError}</p>
        )}
        {passwordSaved && (
          <p className="text-emerald-400 text-xs font-bold mt-4">Password updated successfully.</p>
        )}
        <button
          onClick={handleChangePassword}
          disabled={!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword || changePasswordMutation.isPending}
          className="mt-6 px-8 py-4 rounded-2xl bg-primary text-white text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary/90 transition-all shadow-2xl shadow-primary/40 disabled:opacity-40"
        >
          {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
        </button>
      </div>
    </div>
  );
}