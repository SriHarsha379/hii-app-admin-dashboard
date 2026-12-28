import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  User,
  Mail,
  Shield,
  MapPin,
  Calendar,
  Zap,
  Building2,
  Trophy,
  ChevronRight,
  TrendingUp,
  Clock,
  Activity,
  Star,
  Layers,
  ArrowUpRight,
  CheckCircle2,
  Users2,
  X,
  Globe,
  Phone,
  Instagram,
  Linkedin,
  Facebook,
  Youtube
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { cn, groupByDate } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { GlowCard } from './ui/spotlight-card';
import EventProfilePreview from './EventProfilePreview';
import ClubProfilePreview from './ClubProfilePreview';

import { API_BASE } from '../lib/apiConfig';
const UPLOADS_BASE = API_BASE.replace(/\/api\/v1\/admin\/?$/, '/uploads');
const assetUrl = (f?: string | null) => !f ? '' : (/^https?:\/\//i.test(f) ? f : `${UPLOADS_BASE}/${f}`);
export default function EventAdminProfile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, token } = useAuth();
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [selectedClub, setSelectedClub] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'LIVE' | 'UPCOMING' | 'PAST'>('LIVE');

  const { data: events } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/event/get_all_event`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      return (Array.isArray(json.data) ? json.data : []).map((e: any) => ({
        ...e,
        title: e.venue_name || e.title || 'Untitled event',
        date: e.date || e.start_date || '',
        poster_url: e.venue_image || e.poster_url || '',
      }));
    }
  });

  const { data: clubs } = useQuery({
    queryKey: ['clubs'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/vendor/get_all_vendors`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      return json.data ?? [];
    }
  });

  // FIXED (Final Admin Update, Point 1H): get_all_vendors returns raw
  // Vendor documents only — the real club photo lives on a separate
  // Venue document (venue_image), same as ClubAdminProfile's own
  // venueForClub lookup and Clubs.tsx's merge. business_image alone
  // left Top Partner Clubs showing a dicebear placeholder for clubs
  // that genuinely have a real uploaded photo, just not in that field.
  const { data: venues } = useQuery({
    queryKey: ['venues-event-admin'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/venue/get_all_venues`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      return json.data ?? [];
    }
  });
  const venueImageForClub = (clubId: string) => {
    const match = (Array.isArray(venues) ? venues : []).find((v: any) => {
      const vid = typeof v.vendor_id === 'object' ? v.vendor_id?._id : v.vendor_id;
      return String(vid) === String(clubId);
    });
    return match?.venue_image || '';
  };

  // The event organiser's own vendor record — needed here (moved earlier
  // than before) so the overview-stats query below can use its id. Same
  // lookup pattern as ClubAdminProfile — used to show real verification
  // status instead of assuming the admin is already approved just
  // because they have a dashboard session.
  const ownVendorData = (Array.isArray(clubs) ? clubs : []).find((c: any) => (c._id || c.id) === user?.vendorId || c.name === user?.organisation) || null;

  // FIXED (Point 1): Overview previously showed only two numbers derived
  // client-side from the event list ("Successful Events", "Clubs
  // Available"). The PDF asks for a proper breakdown — Upcoming, Active,
  // Past, Cancelled, Followers, Featured — matching real status/date
  // fields, with Followers a real backend aggregation across the clubs
  // this organiser's events are linked to (an organiser has no venue of
  // their own to track followers against directly).
  const { data: overviewStats } = useQuery({
    queryKey: ['event-organizer-overview-stats', ownVendorData?._id],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/analytics/event-organizer-overview?vendor_id=${ownVendorData._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      return json.data ?? null;
    },
    enabled: Boolean(ownVendorData?._id),
  });

  const eventList = Array.isArray(events) ? events.filter((e: any) => e && typeof e === 'object') : [];

  // FIXED (Point 1): matched against LIVE/UPCOMING/COMPLETED — status
  // values that never actually occur. The real enum is
  // ACTIVE/CANCELLED/PENDING/REJECTED, with "past" derived from end_date
  // rather than its own status (same real-data fix already applied in
  // Events.tsx's statusLabel helper). These tabs were effectively always
  // empty for real events, regardless of how many an organiser had.
  const today = new Date().toISOString().slice(0, 10);
  const eventEndDate = (e: any) => e.end_date || e.date;
  // FIXED (Final Admin Update, Points 1B/1E): "Live" was defined as
  // currently-ongoing-by-date, which duplicated Upcoming in practice
  // (real events here are single-day/short) and wasn't what was
  // actually wanted — "Live events are basically Featured events".
  const liveEvents = eventList.filter(e => e.is_featured);
  // Was capped at .slice(0, 4) — but this is a dedicated full-page tab
  // (same as the LIVE and PAST tabs, neither of which have any cap), not a
  // small preview widget, so silently hiding anything past the 4th
  // upcoming event was inconsistent and easy to mistake for "that's all
  // there is." Still sorted so the soonest events show first.
  const upcomingEvents = eventList
    .filter(e => (e.status === 'ACTIVE' || e.status === 'PENDING') && e.start_date > today)
    .sort((a: any, b: any) => new Date(a.date || a.createdAt || 0).getTime() - new Date(b.date || b.createdAt || 0).getTime());
  const pastEvents = eventList.filter(e => e.status === 'ACTIVE' && eventEndDate(e) < today);

  // FIXED (Points 12, 13): this was just the first 4 entries of the
  // entire global vendor list — unrelated to whether this organizer had
  // ever actually hosted anything there, and it could include other
  // event organizers too (vendor_type: 'event_organizer'), since this
  // list isn't scoped to real clubs at all. Now derived from this
  // organizer's own events (the /event/get_all_event endpoint already
  // scopes to the logged-in organizer server-side), matched against the
  // real clubs (vendor_type !== 'event_organizer') they were actually
  // held at.
  // FIXED (Final Admin Update, Point 1D): was counting a club the
  // moment ANY event (even pending/upcoming) was linked to it. Total
  // Clubs Partnered should reflect real, completed partnerships —
  // scoped to pastEvents (defined above) — and deduped by name, since
  // the same real venue can exist as more than one Vendor record.
  const partnerClubIds = new Set(
    pastEvents
      .map((e: any) => (typeof e.vendor_id === 'object' ? e.vendor_id?._id : e.vendor_id))
      .filter(Boolean)
      .map(String)
  );
  const associatedClubsRaw = (Array.isArray(clubs) ? clubs : [])
    .filter((c: any) => c.vendor_type !== 'event_organizer')
    .filter((c: any) => partnerClubIds.has(String(c._id || c.id)));
  const associatedClubs = Array.from(
    new Map(associatedClubsRaw.map((c: any) => [(c.name || '').trim().toLowerCase(), c])).values()
  );

  // Growth chart data — built from this organizer's own events (the
  // /event/get_all_event endpoint already scopes to the logged-in
  // organizer server-side), grouped by real createdAt dates.
  const eventGrowthBuckets = groupByDate(eventList, (e: any) => e.createdAt, 14, 'day');
  const eventGrowthChartData = eventGrowthBuckets.map((bucket) => ({ date: bucket.label, Events: bucket.count }));

  return (
    <div className="space-y-12 animate-in fade-in duration-700 pb-20">
      {/* Company Profile Header */}
      <GlowCard customSize className="p-8 border-white/10 relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-1000">
          <Layers className="w-80 h-80" />
        </div>

        <div className="flex flex-col md:flex-row gap-10 items-start relative z-10">
          <div className="relative shrink-0">
            {/* FIXED (Point 1): was always a generic building icon,
                regardless of whether the organiser had uploaded a real
                profile photo. Same asset field (business_image) and
                fallback pattern as ClubAdminProfile's venue photo. */}
            <div className="w-40 h-40 rounded-[40px] overflow-hidden border-2 border-primary/20 group-hover:border-primary transition-all duration-700 shadow-2xl bg-primary/10 flex items-center justify-center">
              {ownVendorData?.business_image ? (
                <img
                  src={assetUrl(ownVendorData.business_image)}
                  alt={ownVendorData?.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Building2 className="w-16 h-16 text-primary/60" />
              )}
            </div>
            <div className="absolute -bottom-3 -right-3 p-3 rounded-2xl bg-primary text-white shadow-xl border border-white/20">
              <Zap className="w-5 h-5 fill-current" />
            </div>
          </div>

          <div className="space-y-6 flex-1">
            <div className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                {/* FIXED (Point 4): was reading user.organisation — a snapshot
                    cached at login time — instead of the freshly-fetched
                    vendor record, so a saved company-name change never
                    showed here until the next full re-login. */}
                <h1 className="text-4xl font-black text-white tracking-tighter uppercase leading-none">
                  {ownVendorData?.name || user?.organisation || user?.name || 'Event Admin'}
                </h1>
                <span className={cn(
                  'px-3 py-1 rounded-full border text-[9px] font-black tracking-widest uppercase',
                  ownVendorData?.is_verified ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/20 text-amber-400 border-amber-500/20'
                )}>
                  {ownVendorData?.is_verified ? 'Verified' : 'Pending Verification'}
                </span>
                {/* FIXED (Point 1): company type was collected in Account
                    Settings but never shown anywhere on this profile. */}
                {ownVendorData?.company_type && (
                  <span className="px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[9px] font-black tracking-widest uppercase text-white/60">
                    {ownVendorData.company_type}
                  </span>
                )}
              </div>
              {/* FIXED (Point 1): was a static "Event management profile"
                  caption regardless of what the organiser actually wrote
                  in their own public description. */}
              <p className="text-muted-foreground text-sm font-medium leading-relaxed max-w-xl">
                {ownVendorData?.description || 'No public description added yet.'}
              </p>
              <div className="flex flex-wrap gap-4 pt-2">
                {/* FIXED (Point 1): city was collected at signup but never
                    displayed here, same gap as the other profile fields
                    above. */}
                <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-xl border border-white/5">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  {(typeof ownVendorData?.city === 'object' ? ownVendorData?.city?.city_name : ownVendorData?.city) || 'City not set'}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-xl border border-white/5">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  {user?.email}
                </div>
                {/* FIXED (Point 15): Company Profile had no way to see the
                    organisation's phone, website or social links at all —
                    these were only editable in Account Settings, never
                    shown back here. Each only renders when actually set. */}
                {ownVendorData?.phone_number && (
                  <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-xl border border-white/5">
                    <Phone className="w-3.5 h-3.5 text-primary" />
                    {ownVendorData.phone_number}
                  </div>
                )}
                {ownVendorData?.website && (
                  <a
                    href={/^https?:\/\//i.test(ownVendorData.website) ? ownVendorData.website : `https://${ownVendorData.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-xl border border-white/5 hover:text-primary hover:border-primary/30 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-primary" />
                    Website
                  </a>
                )}
                {ownVendorData?.social_instagram && (
                  <a href={ownVendorData.social_instagram} target="_blank" rel="noreferrer" className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/5 border border-white/5 text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors" title="Instagram">
                    <Instagram className="w-3.5 h-3.5" />
                  </a>
                )}
                {ownVendorData?.social_linkedin && (
                  <a href={ownVendorData.social_linkedin} target="_blank" rel="noreferrer" className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/5 border border-white/5 text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors" title="LinkedIn">
                    <Linkedin className="w-3.5 h-3.5" />
                  </a>
                )}
                {ownVendorData?.social_facebook && (
                  <a href={ownVendorData.social_facebook} target="_blank" rel="noreferrer" className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/5 border border-white/5 text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors" title="Facebook">
                    <Facebook className="w-3.5 h-3.5" />
                  </a>
                )}
                {ownVendorData?.social_youtube && (
                  <a href={ownVendorData.social_youtube} target="_blank" rel="noreferrer" className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/5 border border-white/5 text-muted-foreground hover:text-primary hover:border-primary/30 transition-colors" title="YouTube">
                    <Youtube className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              {/* FIXED (Point 1): replaced the old two client-computed
                  numbers with the full breakdown the PDF asks for, backed
                  by the new /analytics/event-organizer-overview endpoint. */}
              <StatBlock label="Upcoming Events" value={String(overviewStats?.upcomingEvents ?? '—')} />
              {/* FIXED (Point 1B): removed the separate Active Events
                  stat — it always duplicated Upcoming in practice, and
                  what was actually meant by "Active/Live" is Featured
                  Events, already its own stat below. */}
              <StatBlock label="Past Events" value={String(overviewStats?.pastEvents ?? pastEvents.length)} />
              <StatBlock label="Cancelled Events" value={String(overviewStats?.cancelledEvents ?? '—')} />
              <StatBlock label="Featured Events" value={String(overviewStats?.featuredEvents ?? '—')} />
              <StatBlock label="Followers" value={String(overviewStats?.followers ?? '—')} />
              {/* FIXED (Point 15): relabeled from "Clubs Available" — this
                  counts real clubs linked via this organiser's own events
                  (see associatedClubs above), which is exactly what "Total
                  Clubs Partnered" means. Needs real event->club linking to
                  populate (see Point 14 fix in Events.tsx); historical
                  events created before that fix won't be reflected here
                  until they're re-saved with the correct venue. */}
              <StatBlock label="Total Clubs Partnered" value={String(associatedClubs.length)} />
            </div>
          </div>
        </div>
      </GlowCard>

      {/* Shown only while the vendor record behind this profile hasn't
          been verified yet — same messaging as the old dedicated
          Pending Approval page, now surfaced right on the profile
          itself since that's where onboarding now lands the admin. */}
      {ownVendorData && !ownVendorData?.is_verified && (
        <div className="flex items-start gap-4 p-6 rounded-2xl bg-amber-500/10 border border-amber-500/20">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-amber-300 text-xs font-black uppercase tracking-widest mb-1">Pending Verification</p>
            <p className="text-amber-200/70 text-sm leading-relaxed">
              Your details have been submitted for review. A Super Admin needs to approve your account before some features unlock — you'll be notified once that happens.
            </p>
          </div>
        </div>
      )}

      {/* Growth Overview — added alongside wiring this profile into the
          actual "Overview" tab (was previously only reachable at the
          separate /event-profile route). Built the same way as
          ClubAdminProfile's: from this organizer's own events, grouped by
          real createdAt dates over the last 14 days. */}
      <div className="glass-card p-6 rounded-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-wider">Growth Overview</h3>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-1">
              New events — last 14 days
            </p>
          </div>
        </div>
        <div style={{minWidth:0}} className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <AreaChart data={eventGrowthChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorEventAdminEvents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#A855F7" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#A855F7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="date" stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#12121A', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Area type="monotone" dataKey="Events" stroke="#A855F7" strokeWidth={2} fillOpacity={1} fill="url(#colorEventAdminEvents)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-12">
        {/* Events Section with Tabs */}
        <div className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-2">
            <div className="space-y-2">
              <h2 className="text-sm font-black text-white uppercase tracking-[0.3em] flex items-center gap-3">
                <Zap className="w-4 h-4 text-primary fill-primary" />
                Event Analytics
              </h2>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Manage your active, upcoming, and past events</p>
            </div>

            <div className="flex bg-white/5 p-1 rounded-2xl border border-white/5 backdrop-blur-md">
              {(['LIVE', 'UPCOMING', 'PAST'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                    activeTab === tab
                      ? "bg-primary text-white shadow-lg shadow-primary/20"
                      : "text-white/40 hover:text-white"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              {activeTab === 'LIVE' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {liveEvents.length > 0 ? liveEvents.map(event => (
                    <motion.div
                      key={event._id || event.id}
                      onClick={() => setSelectedEvent(event)}
                      className="group relative bg-[#121218] rounded-[40px] border border-white/5 overflow-hidden hover:border-primary/50 transition-all cursor-pointer p-8 flex flex-col gap-8"
                    >
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">Live Now</span>
                          </div>
                          <h3 className="text-3xl font-black text-white group-hover:text-primary transition-colors uppercase tracking-tighter leading-none">{event.title}</h3>
                        </div>
                        <ArrowUpRight className="w-6 h-6 text-white/20 group-hover:text-primary transition-all" />
                      </div>

                      <div className="grid grid-cols-3 gap-6">
                        <LiveMetric icon={<Users2 className="w-4 h-4" />} label="Attendees" value={String(event.attendees || 0)} />
                        <LiveMetric icon={<Activity className="w-4 h-4 text-emerald-400" />} label="Engagement" value="—" />
                        <LiveMetric icon={<Star className="w-4 h-4 text-amber-400" />} label="Scans" value="—" />
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-white/5">
                        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5" />
                          {event.venue_name || event.venue || 'Venue not set'}
                        </p>
                        <div className="flex -space-x-2">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="w-8 h-8 rounded-full border-2 border-[#121218] overflow-hidden">
                              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${event.id}${i}`} alt="" />
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )) : (
                    <div className="col-span-full py-20 text-center glass-card rounded-[40px] border border-dashed border-white/10">
                      <Zap className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">No active live events detected</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'UPCOMING' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {upcomingEvents.map((event, index) => (
                    <motion.div
                      key={event._id || event.id}
                      onClick={() => setSelectedEvent(event)}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.1 }}
                      className="group bg-white/[0.02] border border-white/5 rounded-[40px] p-6 hover:border-primary/30 transition-all cursor-pointer space-y-6"
                    >
                      <div className="aspect-[4/5] rounded-[32px] overflow-hidden border border-white/10 relative">
                        {/* FIXED (Final Admin Update, Point 1F): poster_url
                            holds a bare filename, not a full URL — rendered
                            raw here instead of through assetUrl(), which
                            every other real image in this file uses. */}
                        <img src={assetUrl(event.poster_url) || `https://picsum.photos/seed/${event.id}up/600/800`} className="w-full h-full object-cover transition-all duration-700 group-hover:scale-110" alt="" />
                        <div className="absolute top-4 right-4 px-4 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-black text-white uppercase tracking-widest">
                          {event.date ? new Date(event.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : 'TBD'}
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="px-2">
                        <h4 className="text-xl font-black text-white uppercase tracking-tight truncate">{event.title}</h4>
                        <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mt-1">{typeof event.city === 'object' ? event.city?.city_name : event.city}</p>
                      </div>
                    </motion.div>
                  ))}
                  {upcomingEvents.length === 0 && (
                    <div className="col-span-full py-20 text-center glass-card rounded-[40px] border border-dashed border-white/10">
                      <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Your release schedule is clear</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'PAST' && (
                <div className="space-y-4">
                  {pastEvents.map((event, index) => (
                    <motion.div
                      key={event._id || event.id}
                      onClick={() => setSelectedEvent(event)}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="flex items-center justify-between p-6 rounded-3xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all group cursor-pointer"
                    >
                      <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-black text-white/40 uppercase text-center p-2 leading-tight">
                          {event.date ? new Date(event.date).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) : 'TBD'}
                        </div>
                        <div>
                          <h4 className="text-lg font-bold text-white group-hover:text-primary transition-colors">{event.title}</h4>
                          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest flex items-center gap-2">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            Completed
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-12">
                        <div className="text-right">
                          <span className="text-xl font-black text-white tracking-tighter">{event.attendees}</span>
                          <p className="text-[8px] text-muted-foreground font-black uppercase tracking-widest">Participants</p>
                        </div>
                        <div className="text-right">
                          <span className="text-xl font-black text-emerald-400 tracking-tighter">—</span>
                          <p className="text-[8px] text-muted-foreground font-black uppercase tracking-widest">Growth</p>
                        </div>
                        <button className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center hover:bg-primary hover:border-primary transition-all">
                          <ArrowUpRight className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                  {/* Removed Discovery Archival Deep Dive button as requested */}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Top Clubs Showcase */}
        <div className="space-y-8">
          <div className="flex items-center justify-between px-2">
            <div className="space-y-2">
              <h2 className="text-sm font-black text-white uppercase tracking-[0.3em] flex items-center gap-3">
                <Building2 className="w-4 h-4 text-primary" />
                Top Partner Clubs
              </h2>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Elite venues associated with your success</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {associatedClubs.map((club: any, index: number) => (
              <motion.div
                key={club._id || club.id}
                onClick={() => setSelectedClub(club)}
                whileHover={{ y: -10 }}
                className="group relative bg-gradient-to-br from-[#121218] to-[#0B0B0F] rounded-[40px] border border-white/5 p-8 flex flex-col items-center justify-center text-center gap-6 cursor-pointer hover:border-primary/50 transition-all overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-[0.02] group-hover:opacity-[0.05] transition-opacity">
                   <Trophy className="w-24 h-24 text-primary" />
                </div>

                <div className="relative">
                  <div className="w-28 h-28 rounded-[32px] overflow-hidden border-2 border-white/10 group-hover:border-primary/50 transition-all duration-500 shadow-2xl">
                    <img
                      src={assetUrl(venueImageForClub(club._id || club.id) || club.business_image) || `https://api.dicebear.com/7.x/initials/svg?seed=${club.name}`}
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700"
                      alt=""
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white shadow-xl scale-0 group-hover:scale-100 transition-transform duration-500">
                    <Star className="w-5 h-5 fill-current" />
                  </div>
                </div>

                <div className="space-y-1">
                  <h4 className="text-lg font-black text-white uppercase tracking-tight truncate max-w-[200px]">{club.name}</h4>
                  <p className="text-[10px] font-bold text-primary uppercase tracking-widest">{(typeof club.city === 'object' ? club.city?.city_name : club.city) || '—'}</p>
                </div>

                <div className="w-full pt-6 border-t border-white/5 flex items-center justify-center gap-6">
                  <div className="text-center">
                    <span className="text-xs font-black text-white">—</span>
                    <p className="text-[8px] text-muted-foreground uppercase font-black tracking-tighter">Events Done</p>
                  </div>
                  <div className="w-[1px] h-6 bg-white/10" />
                  <div className="text-center">
                    <span className="text-xs font-black text-emerald-400">—</span>
                    <p className="text-[8px] text-muted-foreground uppercase font-black tracking-tighter">Avg Score</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

      </div>

      {/* Global Back Button for Event Detail */}
      <AnimatePresence>
        {selectedEvent && (
          <motion.button
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onClick={() => setSelectedEvent(null)}
            className="fixed top-8 left-8 z-[200] w-14 h-14 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 flex items-center justify-center text-white hover:bg-black/60 hover:border-primary/50 transition-all group active:scale-95 shadow-2xl"
          >
            <ChevronRight className="w-7 h-7 group-hover:-translate-x-1 transition-transform rotate-180" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Event Details Combined View */}
      <AnimatePresence>
        {selectedEvent && (
          <div key="event-detail-portal">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedEvent(null)}
              className="fixed inset-0 bg-black/90 backdrop-blur-md z-[110]"
            />

            {/* Popup Modal (Calculated Metrics) */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 lg:pr-[420px] pointer-events-none"
            >
              <div className="w-full max-w-4xl bg-[#0F0F12] rounded-[3rem] border border-white/5 overflow-hidden shadow-2xl flex flex-col pointer-events-auto">
                {/* Header */}
                <div className="px-10 py-8 border-b border-white/5 flex items-center justify-between">
                  <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Live Analytics & Operations</h3>
                  {/* Was missing entirely — the only way to close this card
                      was clicking the dark backdrop, which isn't
                      discoverable, so users had no visible way out short of
                      the browser back button. */}
                  <button
                    onClick={() => setSelectedEvent(null)}
                    className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all text-muted-foreground hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-10">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    {/* Left Column */}
                    <div className="space-y-8 text-left">
                      <div className="aspect-[16/10] rounded-[2rem] overflow-hidden border border-white/10 shadow-2xl">
                        {/* FIXED (Final Admin Update, Points 1F/1G): same
                            missing assetUrl() wrapping as the grid card
                            above — this popup opens for a click from any
                            tab (Live/Upcoming/Past), so it was broken for
                            past events too ("Preview events for past
                            events"), not just upcoming ones. */}
                        <img
                          src={assetUrl(selectedEvent.poster_url) || `https://picsum.photos/seed/${selectedEvent.id}/800/600`}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="space-y-4">
                        <h2 className="text-4xl font-black text-white tracking-tight leading-none uppercase">{selectedEvent.title}</h2>
                        <div className="flex gap-3">
                          <span className="px-4 py-1.5 rounded-full bg-primary/10 text-primary text-[10px] font-black uppercase border border-primary/20 tracking-widest">
                            {selectedEvent.status || 'Active'}
                          </span>
                          <span className="px-4 py-1.5 rounded-full bg-white/5 text-white/50 text-[10px] font-black uppercase border border-white/10 tracking-widest">
                            {selectedEvent.city || 'Mumbai, India'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                          <p className="text-[8px] text-white/30 uppercase font-bold tracking-widest mb-1">Peak Attendance</p>
                          <p className="text-lg font-black text-white">{selectedEvent.attendees ?? '—'}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                          <p className="text-[8px] text-white/30 uppercase font-bold tracking-widest mb-1">Scan Velocity</p>
                          <p className="text-lg font-black text-emerald-400">—</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                          <p className="text-[8px] text-white/30 uppercase font-bold tracking-widest mb-1">Engagement</p>
                          <p className="text-lg font-black text-blue-400">—</p>
                        </div>
                      </div>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-4">
                      {/* Attendance Card */}
                      <div className="p-8 rounded-[2.5rem] bg-gradient-to-br from-primary/10 to-transparent border border-primary/20 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-3xl -mr-16 -mt-16" />
                        <div className="relative z-10">
                          <p className="text-[10px] text-white/30 uppercase font-black tracking-widest">Live Attendance</p>
                          <div className="flex items-center justify-between mt-4">
                            <span className="text-6xl font-black text-white">{selectedEvent.attendees ?? '—'}</span>
                            <Users2 className="w-12 h-12 text-white/20" />
                          </div>
                          <div className="mt-6 w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: selectedEvent.capacity_percentage ? `${selectedEvent.capacity_percentage}%` : '0%' }}
                              className="h-full bg-primary shadow-[0_0_15px_rgba(255,45,154,0.5)]"
                            />
                          </div>
                          <div className="flex justify-between items-center mt-2 group">
                             <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest group-hover:text-primary transition-colors">{selectedEvent.capacity_percentage ? `${selectedEvent.capacity_percentage}% Capacity` : "Capacity data unavailable"}</span>
                             <span className="text-[9px] font-bold text-primary uppercase tracking-widest">{selectedEvent.max_capacity ? `Target: ${selectedEvent.max_capacity}` : ""}</span>
                          </div>
                        </div>
                      </div>

                      {/* Control Panel Card */}
                      <div className="p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 space-y-6">
                        <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Operational Controls</h4>
                        <div className="grid grid-cols-1 gap-3">
                           {/* FIXED: neither of these had an onClick, and
                               unlike the event-card buttons above, there's
                               no parent click handler to bubble up to —
                               these were genuinely dead. "Update Live
                               Metrics" now triggers a real refetch of the
                               event/club data on this page. "Emergency
                               Broadcast" routes to the real broadcast
                               feature (Ads & Broadcast) rather than
                               fabricating a separate, undefined system for
                               it — no spec exists for what a distinct
                               "emergency" flow should actually do. */}
                           <button
                             onClick={() => {
                               queryClient.invalidateQueries({ queryKey: ['events'] });
                               queryClient.invalidateQueries({ queryKey: ['clubs'] });
                             }}
                             className="w-full py-4 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black text-white uppercase tracking-widest hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                           >
                             Update Live Metrics
                           </button>
                           <button
                             onClick={() => navigate('/ads-broadcast')}
                             className="w-full py-4 rounded-2xl bg-primary text-white text-[10px] font-black font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all"
                           >
                             Emergency Broadcast
                           </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Side Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 right-0 w-full max-w-[420px] bg-black z-[130] shadow-[0_0_100px_rgba(0,0,0,0.8)] border-l border-white/5 overflow-hidden"
            >
              <EventProfilePreview
                eventData={selectedEvent}
                onClose={() => setSelectedEvent(null)}
                hideCloseButton
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Club Details Drawer */}
      <AnimatePresence>
        {selectedClub && (
          <div key="club-drawer-portal">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedClub(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md z-[110]"
            />
            <motion.div
              key={`club-drawer-${selectedClub.id}`}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 right-0 w-full max-w-[420px] bg-black z-[111] shadow-[0_0_100px_rgba(0,0,0,0.8)] overflow-hidden border-l border-white/5"
            >
              <ClubProfilePreview
                club={selectedClub}
                onClose={() => setSelectedClub(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatBlock({ label, value }: { label: string, value: string }) {
  return (
    <div className="px-5 py-3 rounded-2xl bg-white/5 border border-white/5 flex flex-col items-center hover:border-primary/20 transition-colors group">
      <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest group-hover:text-primary transition-colors">{label}</span>
      <span className="text-2xl font-black text-white mt-1">{value}</span>
    </div>
  );
}

function LiveMetric({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white/5 border border-white/5">
      <div className="text-white/40">{icon}</div>
      <div className="text-center">
        <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest block leading-none">{label}</span>
        <span className="text-xs font-black text-white mt-1 block">{value}</span>
      </div>
    </div>
  );
}