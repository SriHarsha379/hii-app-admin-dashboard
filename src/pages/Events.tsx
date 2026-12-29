import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { setFormDirty } from '../lib/unsavedFormGuard';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { usePagination } from '../hooks/usePagination';
import {
  Plus,
  Search,
  MoreHorizontal,
  Zap,
  User,
  ChevronRight,
  ChevronLeft,
  X,
  Shield,
  Activity,
  ArrowRight,
  Database,
  Loader2,
  Check,
  Info,
  Image,
  Star,
  MapPin,
  Building2,
  Ticket,
  Calendar,
  Clock,
  Users,
  XCircle,
  BarChart2,
  CheckCircle2,
  Download,
  Upload,
  Link as LinkIcon,
  Trash2,
  Edit2,
  Eye,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Lock,
  Ban,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { cn, apiErrorMessage } from '../lib/utils';
import { FilterDropdown } from '../components/FilterDropdown';
import { MultiSelectDropdown } from '../components/MultiSelectDropdown';
import { SingleSelectDropdown } from '../components/SingleSelectDropdown';
import { LocationPicker } from '../components/LocationPicker';
import { FilterPanel } from '../components/FilterPanel';
import { motion, AnimatePresence } from 'motion/react';
import { FormSection, RefinedField } from '../components/RefinedForm';
import { FeatureEventModal } from '../components/FeatureEventModal';
import EventProfilePreview from '../components/EventProfilePreview';
import { Layout as LayoutIcon } from 'lucide-react';

import { API_BASE } from '../lib/apiConfig';
import { useToast } from '../components/Toast';
const UPLOADS_BASE = API_BASE.replace(/\/api\/v1\/admin\/?$/, '/uploads');
const eventImgUrl = (f?: string | null) => !f ? '' : (/^https?:\/\//i.test(f) ? f : `${UPLOADS_BASE}/${f}`);
const statusColors: any = {
  ACTIVE:    'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  PAST:      'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  CANCELLED: 'bg-red-500/10 text-red-400 border-red-500/20',
  UPCOMING:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  LIVE:      'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  // FIXED: no PENDING entry at all meant it silently fell back to the
  // same green used for ACTIVE, making an unapproved event look
  // indistinguishable from a live one.
  PENDING:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const eventId   = (e: any) => e?._id || e?.id || '';
const statusLabel = (e: any) => {
  // FIXED (Point 7): matches the real status enum (ACTIVE/CANCELLED/
  // PENDING/REJECTED) instead of LIVE/UPCOMING/COMPLETED, which never
  // actually occur in the data.
  const end = e.end_date || e.date;
  if (e.status === 'ACTIVE' && end && new Date(end) < new Date()) return 'PAST';
  return e.status || 'ACTIVE';
};

// ─── ImageUploadZone ──────────────────────────────────────────────────────────
function ImageUploadZone({
  label, hint, value, onChange, onFileChange, aspect,
}: { label: string; hint: string; value: string; onChange: (url: string) => void; onFileChange: (file: File | null) => void; aspect: string }) {
  const inputRef   = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const prevUrlRef = useRef<string>('');

  const handleFile = (file: File) => {
    setError('');
    // ISSUE 15 FIX: revoke previous blob URL before creating a new one
    if (prevUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(prevUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    prevUrlRef.current = url;
    onFileChange(file);
    onChange(url);
  };

  return (
    <div className="space-y-3">
      <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1 block">{label}</label>
      <div
        className={cn(aspect, 'w-full rounded-[40px] bg-[#09090B] border-2 border-dashed border-white/5 flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-white/[0.04] hover:border-primary/30 transition-all group relative overflow-hidden')}
        onClick={() => inputRef.current?.click()}
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        onDragOver={(e) => e.preventDefault()}
      >
        {value && (
          <>
            <img src={(/^https?:\/\//i.test(value) || value.startsWith('blob:')) ? value : `${UPLOADS_BASE}/${value}`} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="text-[11px] font-black uppercase text-white tracking-[0.2em]">Change Image</span>
            </div>
          </>
        )}
        {!value && (
          <>
            <div className="w-16 h-16 rounded-[24px] bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-primary/20 transition-all relative z-10 shadow-2xl">
              <Upload className="w-8 h-8 text-white/20 group-hover:text-primary transition-colors" />
            </div>
            <div className="space-y-2 text-center relative z-10">
              <span className="text-[11px] font-black uppercase text-white/40 tracking-[0.2em] block">Upload Image</span>
              <span className="text-[9px] font-bold text-white/10 uppercase tracking-widest">{hint}</span>
            </div>
          </>
        )}
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>
      {error && <p className="text-[10px] text-red-400 font-bold ml-2">{error}</p>}
    </div>
  );
}

// ─── GalleryUploadZone ────────────────────────────────────────────────────────
// FIXED: same pre-upload problem as ImageUploadZone — now holds raw Files
// via onFilesChange for direct multipart submission, using local preview URLs.
function GalleryUploadZone({ urls, onChange, onFilesChange, onRemove }: { urls: string[]; onChange: (u: string[]) => void; onFilesChange: (i: number, f: File) => void; onRemove?: (i: number) => void }) {
  const handleFile = (index: number, file: File) => {
    onFilesChange(index, file);
    const next = [...urls]; next[index] = URL.createObjectURL(file); onChange(next);
  };
  return (
    <div className="space-y-3">
      <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1 block">Gallery Preview</label>
      <div className="grid grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => {
          const ref = React.createRef<HTMLInputElement>();
          return (
            <div key={i} className="aspect-square rounded-3xl bg-[#09090B] border border-white/5 flex items-center justify-center hover:bg-white/5 transition-colors cursor-pointer group relative overflow-hidden" onClick={() => ref.current?.click()}>
              {urls[i] ? (
                <>
                  <img src={(/^https?:\/\//i.test(urls[i]) || urls[i].startsWith('blob:')) ? urls[i] : `${UPLOADS_BASE}/${urls[i]}`} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    <Upload className="w-5 h-5 text-white" />
                    {onRemove && (
                      <button type="button" onClick={(e) => { e.stopPropagation(); onRemove(i); }}
                        className="w-7 h-7 rounded-full bg-red-500/80 flex items-center justify-center hover:bg-red-500 transition-all">
                        <X className="w-4 h-4 text-white" />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <Plus className="w-6 h-6 text-white/10 group-hover:text-primary transition-colors" />
              )}
              <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(i, f); }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Confirm Delete Dialog ────────────────────────────────────────────────────
function DeleteConfirmDialog({ event, onConfirm, onCancel, isDeleting }: { event: any; onConfirm: () => void; onCancel: () => void; isDeleting: boolean }) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="glass-card w-full max-w-md rounded-3xl border border-red-500/20 overflow-hidden shadow-2xl p-8 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-white uppercase tracking-tight">Delete Event</h3>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">This action cannot be undone</p>
          </div>
        </div>
        <p className="text-sm text-white/60 leading-relaxed">
          Are you sure you want to delete <span className="text-white font-bold">"{event.title}"</span>? This will permanently remove it from the database.
        </p>
        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="flex-1 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all">
            Cancel
          </button>
          <button onClick={onConfirm} disabled={isDeleting} className="flex-1 py-3.5 rounded-2xl bg-red-500/20 border border-red-500/30 text-[11px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            {isDeleting ? 'Deleting…' : 'Delete Event'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Row Actions Menu ─────────────────────────────────────────────────────────
function RowActionsMenu({ event, onEdit, onDelete, onPreview, onAnalytics, onCancel, showAnalyticsBtn }: {
  event: any; onEdit: () => void; onDelete: () => void;
  onPreview: () => void; onAnalytics: () => void; onCancel: () => void; showAnalyticsBtn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, right: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (btnRef.current && btnRef.current.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
    }
    setOpen(v => !v);
  };

  return (
    <div className="relative" onClick={e => e.stopPropagation()}>
      <button
        ref={btnRef}
        onClick={handleOpen}
        className="p-2 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.1 }}
            style={{ position: "absolute", top: "100%", right: 0, zIndex: 9999 }}
            className="w-44 bg-[#09090B] border border-white/10 rounded-2xl shadow-2xl overflow-hidden py-1"
            onMouseDown={e => e.stopPropagation()}
          >
            <button onClick={(e) => { e.stopPropagation(); setOpen(false); onPreview(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold text-white/60 hover:text-white hover:bg-white/5 transition-all text-left">
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
            <button onClick={(e) => { e.stopPropagation(); setOpen(false); onEdit(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold text-white/60 hover:text-white hover:bg-white/5 transition-all text-left">
              <Edit2 className="w-3.5 h-3.5" /> Edit
            </button>
            {showAnalyticsBtn && (
              <button onClick={(e) => { e.stopPropagation(); setOpen(false); onAnalytics(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold text-white/60 hover:text-white hover:bg-white/5 transition-all text-left">
                <BarChart2 className="w-3.5 h-3.5" /> Analytics
              </button>
            )}
            {event.status !== 'CANCELLED' && (
              <button onClick={(e) => { e.stopPropagation(); setOpen(false); onCancel(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold text-amber-400 hover:bg-amber-500/10 transition-all text-left">
                <Ban className="w-3.5 h-3.5" /> Cancel Event
              </button>
            )}
            <div className="h-px bg-white/5 my-1" />
            <button onClick={(e) => { e.stopPropagation(); setOpen(false); onDelete(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold text-red-400 hover:bg-red-500/10 transition-all text-left">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Events() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const { success: toastSuccess, error: toastError } = useToast();

  const [viewMode,       setViewMode]       = useState<'grid' | 'table'>('table');
  const [searchTerm,     setSearchTerm]     = useState('');
  const resetPage = () => setCurrentPage(1);
  const [filterStatus,   setFilterStatus]   = useState('ALL');
  const [filterCity,     setFilterCity]     = useState('ALL');
  const [sortField,      setSortField]      = useState('date');
  const [sortOrder,      setSortOrder]      = useState<'asc' | 'desc'>('desc');
  const [selectedEvent,  setSelectedEvent]  = useState<any>(null);
  const [isCreatingEvent,setIsCreatingEvent]= useState(false);
  const [isEditingEvent, setIsEditingEvent] = useState(false);

  // FIXED (Point 5): the Create/Edit Event form (and any image the admin
  // has uploaded into it) is lost the moment they click away to another
  // sidebar page — React Router unmounts this whole page, and there's
  // nowhere else an in-progress File object can live. Confirmed directly
  // with the client: this is what they meant by "poster/logo images not
  // persisting", not switching between steps inside the form itself.
  // Warns before that navigation happens instead, in Layout.tsx's
  // sidebar links, and before an actual tab close/refresh too.
  useEffect(() => {
    const open = isCreatingEvent || isEditingEvent;
    setFormDirty(
      open,
      "You have an event form open with unsaved changes — any uploaded image will be lost if you leave. Continue?"
    );
    return () => setFormDirty(false);
  }, [isCreatingEvent, isEditingEvent]);

  // FIXED: setIsCreatingEvent(false) right before the post-save
  // window.location.href redirect (below) doesn't help here — setState
  // is async, so this handler's closure (last refreshed on the previous
  // render) still saw isCreatingEvent/isEditingEvent as true in the same
  // tick as the redirect call, still blocking it with a native "Leave
  // site?" prompt even though the save had already succeeded. A ref
  // updates synchronously regardless of render timing, so setting it
  // right before the redirect actually takes effect immediately.
  const skipUnloadWarningRef = useRef(false);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (skipUnloadWarningRef.current) return;
      if (isCreatingEvent || isEditingEvent) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isCreatingEvent, isEditingEvent]);
  const [showAnalytics,  setShowAnalytics]  = useState<any>(null);
  const [isSubmitting,   setIsSubmitting]   = useState(false);
  const [submitError,    setSubmitError]    = useState('');
  const [isPreviewing,   setIsPreviewing]   = useState(false);
  const [isFeaturing,    setIsFeaturing]    = useState(false);
  const [isViewingFeatured, setIsViewingFeatured] = useState(false);
  const [deleteTarget,   setDeleteTarget]   = useState<any>(null);
  const [cancelTarget,   setCancelTarget]   = useState<any>(null);
  const [cancelReason,   setCancelReason]   = useState('');
  const [isDeleting,     setIsDeleting]     = useState(false);
  // ISSUE 19 FIX: client-side load-more pagination
  const LIST_PAGE_SIZE = 25;
  const [listPage, setListPage] = useState(1);
  const [creationStep,   setCreationStep]   = useState(1);
  const [modalKey,       setModalKey]       = useState(0); // increment to force modal remount


  // Scroll modal body to top whenever step changes
  React.useEffect(() => {
    const el = document.getElementById('modal-scroll-body');
    if (el) el.scrollTop = 0;
  }, [creationStep, isCreatingEvent]);

  const blankForm = {
    title: '', city: '', venue_id: '', vendor_id: '', capacity: '',
    genre: [] as string[], event_type: [] as string[],
    date: '', end_date: '', is_multi_day: false, start_time: '', end_time: '', description: '', is_recurring: false, recurrence_frequency: 'weekly', recurrence_days: [] as string[],
    address: '', latitude: '', longitude: '',
    poster_url: '', landscape_url: '',
    gallery_urls: ['', '', '', ''] as string[],
    ticketing_link: '',
  };
  const [eventFormData, setEventFormData] = useState<any>(blankForm);
  // Raw File objects for the required backend multipart fields — separate
  // from eventFormData since Files can't round-trip through JSON/local
  // storage the way the rest of the form state does.
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [landscapeFile, setLandscapeFile] = useState<File | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<(File | null)[]>([null, null, null, null]);

  // ── Queries (FIXED: correct paths + response unwrapping) ─────────────────────
  const { data: events, isLoading } = useQuery({
    queryKey: ['events', 'admin-list'],
    staleTime: 60 * 1000, // 1 min cache — reduces refetch lag
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/events/list`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      const raw = Array.isArray(json.data) ? json.data : [];
      // Normalize backend field names to what this page renders (name is
      // stored as venue_name; city is a populated { city_name } object).
      return raw.map((e: any) => ({
        ...e,
        title:         e.title || e.venue_name || e.event_name || '',
        genre:         [...new Set(Array.isArray(e.genre) ? e.genre : (typeof e.genre === 'string' && e.genre.startsWith('[') ? (() => { try { return JSON.parse(e.genre); } catch(x) { return []; } })() : (e.genre ? [e.genre] : [])))],
        city:          (typeof e.city_id === 'object' && e.city_id) ? (e.city_id.city_name || '') : (e.city || ''),
        date:          e.date || e.start_date || '',
        // venue_image is the backend field name — map to poster_url so all
        // existing image references (eventImgUrl(event.poster_url)) work
        poster_url:    e.venue_image || e.poster_url || '',
        // gallery_images is the backend field — map to landscape_urls
        landscape_urls: Array.isArray(e.gallery_images) && e.gallery_images.length
          ? e.gallery_images
          : (Array.isArray(e.landscape_urls) ? e.landscape_urls : []),
        description:   e.about || e.description || '',
      }));
    },
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  useEffect(() => {
    if (user?.role === 'CLUB_ADMIN' && !searchParams.get('edit') && !searchParams.get('focus') && !searchParams.get('create')) navigate('/clubs', { replace: true });
  }, []);
  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId || !Array.isArray(events)) return;
    const m = (events as any[]).find((x: any) => String(x._id || x.id) === editId);
    if (m) { openEdit(m); setSearchParams({}, { replace: true }); }
  }, [searchParams, events]);
  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (!focusId || !Array.isArray(events)) return;
    const match = (events as any[]).find((x: any) => String(x._id || x.id) === focusId);
    if (match) { setSelectedEvent(match); setIsPreviewing(true); }
  }, [searchParams, events]);

  // ✅ Pending events for approval
  // SECURITY FIX: this query had no role check at all — it fired for
  // every logged-in user, and the backend had no check either (fixed
  // separately in getPendingEvents), so any Club/Event Admin could see
  // and act on every other organisation's pending events.
  // Pending-events query/mutation removed from here — the dedicated
  // Pending Events page (PendingEvents.tsx) already covers this, and
  // keeping a second copy embedded in this page risked the two showing
  // inconsistent data.

  const { data: cities } = useQuery({
    queryKey: ['cities'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/city/get_all_cities`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const { data: genres } = useQuery({
    queryKey: ['genres'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/genre/get_all_genres`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      return json.data ?? [];
    },
  });

  // FIXED: there was no eventTypeRoute.js on the backend — "event types" are
  // actually Category documents with category_type: 1 (2 = Venue), same
  // fix applied in ManageFilters.tsx and ClubOnboarding.tsx.
  const { data: eventTypes } = useQuery({
    queryKey: ['eventTypes'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/category/get_category`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      const list = Array.isArray(json.data) ? json.data : [];
      return list.filter((c: any) => c.category_type === 1);
    },
  });

  const { data: vendors } = useQuery({
    queryKey: ['mongo-vendors'],
    queryFn: async () => {
      const [vendorRes, venueRes] = await Promise.all([
        fetch(`${API_BASE}/vendor/get_all_vendors`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/venue/get_all_venues`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const vendorData = (await vendorRes.json()).data ?? [];
      const allVenues = (await venueRes.json()).data ?? [];
      const vendorIds = new Set(vendorData.map((v: any) => String(v._id || v.id)));
      const orphanVenues = allVenues
        .filter((v: any) => {
          const vid = typeof v.vendor_id === 'object' ? v.vendor_id?._id : v.vendor_id;
          return !vid || !vendorIds.has(String(vid));
        })
        .map((v: any) => ({ ...v, name: v.venue_name, _id: v._id }));
      return [...vendorData, ...orphanVenues];
    },
  });

  const vendorList   = Array.isArray(vendors) ? vendors : [];
  const getVendorId  = (e: any) => { if (!e) return ''; if (typeof e.vendor_id === 'object') return e.vendor_id?._id || e.vendor_id?.id || ''; return e.vendor_id || e.venue_id || ''; };

  // EVENT_ADMIN accounts should only ever create/edit events for their own
  // organisation — previously the create form always started with a blank
  // vendor picker and required manually finding + selecting themselves out
  // of every vendor in the system, which is confusing and risks accidentally
  // creating an event under someone else's account. Super/Normal Admin still
  // get the full picker, since they manage on behalf of any vendor.
  const isEventAdmin = user?.role === 'EVENT_ADMIN';
  const isClubAdmin = user?.role === 'CLUB_ADMIN';
  // vendorId is the real link (set at claim/onboarding time on the backend);
  // name-matching is kept only as a fallback for any admin not yet linked
  // by ID, and is what previously caused two same-named vendors (e.g. two
  // franchise locations) to collide with each other.
  const ownVendor = isEventAdmin ? (vendorList.find((v: any) => (v._id || v.id) === user?.vendorId) || vendorList.find((v: any) => v.name === user?.organisation)) : null;
  const ownClub = isClubAdmin ? (vendorList.find((v: any) => (v._id || v.id) === user?.vendorId) || vendorList.find((v: any) => v.name === user?.organisation)) : null;
  const ownClubCityId = ownClub ? (typeof ownClub.city === 'object' ? ownClub.city?._id : ownClub.city) : '';
  const ownClubCityName = ownClub ? (typeof ownClub.city === 'object' ? ownClub.city?.city_name : '') : '';

  // FIXED: originally sat much earlier in the file (right after
  // useSearchParams/useNavigate), but its dependency array references
  // ownVendor/ownClub/ownClubCityId — a dependency array is evaluated
  // immediately when useEffect() is called, not deferred like the
  // callback body, so referencing consts not yet declared at that point
  // in the same render threw "Cannot access before initialization" every
  // time this page loaded. Moved down here, after those consts actually
  // exist.
  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setEventFormData({
        ...blankForm,
        vendor_id: ownVendor?._id || ownClub?._id || '',
        venue_id: ownVendor?._id || ownClub?._id || '',
        capacity: (ownVendor?.capacity || ownClub?.capacity) ? String(ownVendor?.capacity || ownClub?.capacity) : '',
        city: ownClubCityId || '',
        address: ownVendor?.address || ownClub?.address || '',
        latitude: (ownVendor?.latitude ?? ownClub?.latitude) != null ? String(ownVendor?.latitude ?? ownClub?.latitude) : '',
        longitude: (ownVendor?.longitude ?? ownClub?.longitude) != null ? String(ownVendor?.longitude ?? ownClub?.longitude) : '',
      });
      setIsCreatingEvent(true);
      setCreationStep(1);
      setSearchParams({}, { replace: true });
    }
  }, [ownVendor, ownClub, ownClubCityId]);
  const getVendorName = (id: string) => vendorList.find((v: any) => (v._id || v.id) === id)?.name || '';

  // ── Mutations ──────────────────────────────────────────────────────────────
  // FIXED: was POSTing JSON to the wrong URL entirely (`/events` instead of
  // `/events/create_event`). Real backend expects multipart/form-data with
  // specific field names (venue_name, city_id, category_ids as a JSON
  // string, address, latitude, longitude, venue_image as a file, etc.) —
  // see buildEventFormData() below, shared with the update mutation.
  const buildEventFormData = () => {
    const body = new FormData();
    body.append('venue_name', eventFormData.title);
    body.append('city_id', eventFormData.city);
    body.append('category_ids', JSON.stringify(eventFormData.event_type || []));
    // ISSUE 12 FIX: genre was silently discarded — now sent to backend
    body.append('genre', JSON.stringify(eventFormData.genre || []));
    body.append('start_time', eventFormData.start_time);
    body.append('end_time', eventFormData.end_time);
    body.append('address', eventFormData.address);
    body.append('start_date', eventFormData.date);
    body.append('is_multi_day', String(eventFormData.is_multi_day || false));
    if (eventFormData.is_multi_day && eventFormData.end_date) body.append('end_date', eventFormData.end_date);
    body.append('is_recurring', String(eventFormData.is_recurring || false));
    if (eventFormData.is_recurring) {
      body.append('recurrence_frequency', eventFormData.recurrence_frequency || 'weekly');
      body.append('recurrence_days', JSON.stringify(eventFormData.recurrence_days || []));
    }
    body.append('about', eventFormData.description || '');
    if (eventFormData.ticketing_link) body.append('ticketing_link', eventFormData.ticketing_link);
    body.append('latitude', eventFormData.latitude || '0');
    body.append('longitude', eventFormData.longitude || '0');
    if (eventFormData.vendor_id) body.append('vendor_id', eventFormData.vendor_id);
    if (eventFormData.capacity) body.append('capacity', eventFormData.capacity);
    // FIX: genre was collected in the form but never appended to the
    // multipart body, so it was silently discarded on every save.
    if (Array.isArray(eventFormData.genre) && eventFormData.genre.length > 0) {
      body.append('genre_ids', JSON.stringify(eventFormData.genre));
    }
    if (Array.isArray(eventFormData.genre) && eventFormData.genre.length) {
      body.append('genre', JSON.stringify(eventFormData.genre));
    }
    // ISSUE 17 FIX: send existing URLs back when no new file selected
    if (posterFile) {
      body.append('venue_image', posterFile);
    } else if (eventFormData.poster_url) {
      body.append('existing_poster_url', eventFormData.poster_url);
    }
    if (landscapeFile) {
      body.append('event_layout_images', landscapeFile);
    } else if (eventFormData.landscape_url) {
      body.append('existing_landscape_url', eventFormData.landscape_url);
    }
    // ✅ Fix Points 1&2 — always send existing gallery so deletions are respected
    const keptGalleryUrls = (eventFormData.gallery_urls || []).filter((url, i) => url && !galleryFiles[i]);
    body.append('existing_gallery_images', JSON.stringify(keptGalleryUrls));
    galleryFiles.forEach((f) => {
      if (f) body.append('gallery_images', f);
    });
    return body;
  };

  const createEventMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/events/create_event`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: buildEventFormData(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to create event'));
      }
      return json;
    },
    onSuccess: () => {
      // FIXED: redirecting last (after closing the modal and showing a
      // toast) meant Club Admins briefly saw the unfiltered /events list
      // flash on screen before the hard redirect kicked in. Checking and
      // redirecting first, before any of that, means they go straight to
      // a correct /clubs — no flash, no stale mixed list, ever.
      // FIXED: isCreatingEvent/isEditingEvent were still true at this
      // point, so the beforeunload guard below (which exists to warn
      // about a genuinely unsaved form) intercepted this redirect too,
      // showing a native "Leave site?" confirmation even though the
      // save had already succeeded. Clearing them first lets the
      // redirect through silently, like it's meant to.
      if (user?.role === 'CLUB_ADMIN') { skipUnloadWarningRef.current = true; setIsCreatingEvent(false); setIsEditingEvent(false); window.location.href = '/app/admin/clubs'; return; }
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      setIsCreatingEvent(false); setEventFormData(blankForm); setCreationStep(1);
      success(isEditingEvent ? 'Event updated' : 'Event created', 'Changes saved successfully');
      setPosterFile(null); setLandscapeFile(null); setGalleryFiles([null, null, null, null]);
    },
  });

  // FIXED: same URL + multipart problem as create, plus the real endpoint is
  // PUT `/events/update_event/:id`, not `/events/:id`.
  const updateEventMutation = useMutation({
    mutationFn: async () => {
      const id = eventFormData.id;
      const res = await fetch(`${API_BASE}/events/update_event/${id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: buildEventFormData(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to update event'));
      }
      return json;
    },
    onSuccess: (json: any) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      // FIXED: same reordering as createEventMutation — redirect first,
      // before anything else, so a Club Admin never sees a flash of the
      // unfiltered /events list before landing on a correct /clubs.
      // FIXED: isCreatingEvent/isEditingEvent were still true at this
      // point, so the beforeunload guard below (which exists to warn
      // about a genuinely unsaved form) intercepted this redirect too,
      // showing a native "Leave site?" confirmation even though the
      // save had already succeeded. Clearing them first lets the
      // redirect through silently, like it's meant to.
      if (user?.role === 'CLUB_ADMIN') { skipUnloadWarningRef.current = true; setIsCreatingEvent(false); setIsEditingEvent(false); window.location.href = '/app/admin/clubs'; return; }
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      setIsCreatingEvent(false); setIsEditingEvent(false);
      // ✅ Point 7 fix — update selectedEvent with fresh data so preview shows new images
      if (json?.data) setSelectedEvent(json.data);
      else setSelectedEvent(null);
      setEventFormData(blankForm); setCreationStep(1);
      setPosterFile(null); setLandscapeFile(null); setGalleryFiles([null, null, null, null]);
    },
  });

  // FIXED: real backend path is DELETE /events/delete_event/:id (this one
  // doesn't require multipart, so it's a straightforward URL fix).
  const cancelEventMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await fetch(`${API_BASE}/events/cancel/${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!res.ok || json?.success === false) throw new Error(json?.message || 'Failed to cancel event');
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      // FIXED: Clubs.tsx (the actual page Club/Event Admins use day-to-
      // day) reads from a separate query key, 'events-admin' — creating
      // or editing an event here never told that cache anything changed,
      // so after publishing, Clubs.tsx kept showing stale data (mixed
      // past/active events) until a full page reload refetched it fresh.
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      setCancelTarget(null);
      setCancelReason('');
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/events/delete_event/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete event');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      // FIXED: Clubs.tsx (the actual page Club/Event Admins use day-to-
      // day) reads from a separate query key, 'events-admin' — creating
      // or editing an event here never told that cache anything changed,
      // so after publishing, Clubs.tsx kept showing stale data (mixed
      // past/active events) until a full page reload refetched it fresh.
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      setDeleteTarget(null);
    },
  });

  // FIXED: real endpoint is POST /events/feature/:id (was hitting a
  // nonexistent /events/feature with no route at all).
  const featureEventMutation = useMutation({
    mutationFn: async (data: { city: string; eventId: string; duration: number }) => {
      const res = await fetch(`${API_BASE}/events/feature/${data.eventId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ duration: data.duration, city: data.city }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to feature event'));
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      // FIXED: Clubs.tsx (the actual page Club/Event Admins use day-to-
      // day) reads from a separate query key, 'events-admin' — creating
      // or editing an event here never told that cache anything changed,
      // so after publishing, Clubs.tsx kept showing stale data (mixed
      // past/active events) until a full page reload refetched it fresh.
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['featured-events'], refetchType: 'all' });
    },
  });

  const unfeatureEventMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/events/unfeature/${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to unfeature event');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'], refetchType: 'all' });
      // FIXED: Clubs.tsx (the actual page Club/Event Admins use day-to-
      // day) reads from a separate query key, 'events-admin' — creating
      // or editing an event here never told that cache anything changed,
      // so after publishing, Clubs.tsx kept showing stale data (mixed
      // past/active events) until a full page reload refetched it fresh.
      queryClient.invalidateQueries({ queryKey: ['events-admin'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['featured-events'], refetchType: 'all' });
    },
  });

  const { data: featuredEvents, isLoading: featuredLoading } = useQuery({
    queryKey: ['featured-events'],
    staleTime: 0,
    refetchOnMount: true,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/events/featured`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    },
    enabled: true, // ✅ Point 4 fix — always fetch to show star in list
  });

  // ── Derived stats ──────────────────────────────────────────────────────────
  // FIXED: genre can come back as a JSON-encoded string (e.g.
  // '["AFRO HOUSE","JAZZ"]') rather than a real array — every other
  // normalization in this file already handles that case (see the
  // separate genre-parsing logic elsewhere), but this one, the actual
  // source for the main table/card list, never did — so genre rendered
  // as a raw bracketed string instead of parsed, comma-joined values.
  const parseGenre = (g: any) => {
    if (Array.isArray(g)) return g;
    if (typeof g === 'string' && g.startsWith('[')) {
      try { return JSON.parse(g); } catch { return g ? [g] : []; }
    }
    return g ? [g] : [];
  };
  // FIXED (Point 3): pending events were showing up here under ALL
  // status before Super Admin approval — the default filter view
  // (filterStatus === 'ALL') never excluded PENDING at all, so a
  // just-submitted event appeared in the main Events table immediately,
  // alongside Pending Events where it's actually meant to be reviewed
  // first. Approved/rejected events still flow through normally once
  // their status changes away from PENDING.
  // FURTHER FIXED: that exclusion applied unconditionally, so an Event
  // Organizer couldn't see their own just-submitted event anywhere at
  // all until a Super Admin approved it — which looked exactly like the
  // submission had silently failed. An Event Admin still needs to see
  // their own pending submissions (with a Pending badge); only
  // SUPER_ADMIN/CLUB_ADMIN route PENDING through the separate Pending
  // Events queue instead.
  const eventList        = Array.isArray(events)
    ? events
        .filter((e: any) => isEventAdmin || e.status !== 'PENDING')
        .map((e: any) => ({ ...e, title: e.title || e.venue_name || e.event_name || 'Untitled', genre: parseGenre(e.genre) }))
    : [];

  const filteredEvents = eventList.filter((e: any) => {
    const _name = (e.venue_name || e.title || e.event_name || '').toLowerCase();

    const matchesSearch  = _name.includes(searchTerm.toLowerCase()) || (e.city || '').toLowerCase().includes(searchTerm.toLowerCase());
    // FIXED (Point 7): the real Event status enum is PENDING / ACTIVE /
    // REJECTED / CANCELLED (confirmed directly against the database —
    // there is no LIVE, UPCOMING or COMPLETED status anywhere in the
    // data). Checking for those non-existent values meant selecting
    // "Active" here always returned zero events, in every city, which is
    // exactly the symptom reported ("no events" when filtering city +
    // status together) — it wasn't a city-matching problem at all.
    // "Past" has no literal status of its own; it means the event's own
    // end date (or start date, for single-day events) has already gone by.
    let   matchesStatus  = true;
    const eventEnded = (() => {
      const end = e.end_date || e.date;
      return !!end && new Date(end) < new Date();
    })();
    if      (filterStatus === 'ACTIVE')    matchesStatus = e.status === 'ACTIVE' && !eventEnded;
    else if (filterStatus === 'PAST')      matchesStatus = eventEnded;
    else if (filterStatus !== 'ALL')       matchesStatus = e.status === filterStatus;
    const matchesCity = filterCity === 'ALL' || (e.city || '').toLowerCase() === filterCity.toLowerCase();
    // Club Admin only sees their own events
    const _ownId = user?.vendorId || vendorList.find((v: any) => v.name === user?.organisation)?._id;
    const matchesOrg = (user?.role !== 'CLUB_ADMIN') || (e.vendor_id?.name === user?.organisation || (!!_ownId && String(getVendorId(e)) === String(_ownId)));
    return matchesSearch && matchesStatus && matchesCity && matchesOrg;
  }).sort((a: any, b: any) => {
    let aValue = a[sortField];
    let bValue = b[sortField];

    if (sortField === 'date') {
      aValue = aValue ? new Date(aValue).getTime() : 0;
      bValue = bValue ? new Date(bValue).getTime() : 0;
    } else {
      if (typeof aValue === 'string') aValue = aValue.toLowerCase();
      if (typeof bValue === 'string') bValue = bValue.toLowerCase();
    }

    if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const pg = usePagination(filteredEvents, 20);
  React.useEffect(() => { pg.setPage(1); }, [searchTerm]);

  // Was computed from the full unfiltered `eventList`, so the top stat
  // cards never matched whatever the search/status/city filters below had
  // narrowed the table down to. Now derived from `filteredEvents` instead.


  const liveCount        = filteredEvents.filter((e: any) => e.status === 'ACTIVE').length;
  const cancelledCount   = filteredEvents.filter((e: any) => e.status === 'CANCELLED').length;
  const totalAttendance  = filteredEvents.reduce((s: number, e: any) => s + (Number(e.attendance)   || 0), 0);
  const totalTicketsSold = filteredEvents.reduce((s: number, e: any) => s + (Number(e.tickets_sold) || 0), 0);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const SortIcon = ({ field }: { field: string }) =>
    sortField === field
      ? (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-primary" /> : <ArrowDown className="w-3 h-3 text-primary" />)
      : <ArrowUpDown className="w-3 h-3 opacity-50" />;

  // ── CSV Export ─────────────────────────────────────────────────────────────
  // ISSUE 20 FIX: RFC 4180 CSV escaping
  const csvEsc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const exportData = () => {
    const headers = ['Title', 'City', 'Date', 'Status', 'Attendance', 'Genre'];
    const rows = pg.pageItems.map((e: any) => [
      csvEsc(e.title),
      csvEsc(e.city),
      csvEsc(e.date),
      csvEsc(e.status),
      csvEsc(e.attendance ?? 0),
      csvEsc(Array.isArray(e.genre) ? e.genre.join(', ') : (e.genre || '')),
    ]);
    const csv  = [headers.join(','), ...rows.map((r: string[]) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `events-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    setSubmitError(''); setIsSubmitting(true);
    try {
      const vendor_id = eventFormData.vendor_id || eventFormData.venue_id;
      const missing: string[] = [];
      if (!eventFormData.title)       missing.push('Event Title');
      if (!vendor_id)                 missing.push('Venue');
      if (!eventFormData.date)        missing.push('Event Date');
      if (!eventFormData.start_time)  missing.push('Start Time');
      if (!eventFormData.end_time)    missing.push('End Time');
      if (!eventFormData.city)        missing.push('City');
      if (!eventFormData.address)     missing.push('Address');
      if (!eventFormData.latitude || !eventFormData.longitude) missing.push('Location (pick a point on the map)');
      if (missing.length) { setSubmitError(`Please fill in: ${missing.join(', ')}`); return; }

      if (isEditingEvent && eventFormData.id) {
        await updateEventMutation.mutateAsync();
      } else {
        await createEventMutation.mutateAsync();
      }
    } catch (e: any) {
      setSubmitError(e.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ✅ Point 7 — ESC key to close preview
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPreviewing) { setSelectedEvent(null); setIsPreviewing(false); if (user?.role === 'CLUB_ADMIN') navigate('/clubs'); }
        if (isCreatingEvent) { setIsCreatingEvent(false); setIsEditingEvent(false); }
        if (isFeaturing) setIsFeaturing(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isPreviewing, isCreatingEvent, isFeaturing]);

  // ── Open Edit ──────────────────────────────────────────────────────────────
  const openEdit = (event: any) => {
    // Build the pre-filled form FIRST before opening the modal
    const filled = {
      id:            eventId(event),
      title:         event.venue_name    || event.title || '',
      city:          (typeof event.city_id === 'object' && event.city_id)
                       ? (event.city_id._id || event.city_id.id || '')
                       : (typeof event.city === 'object' && event.city)
                       ? (event.city._id || event.city.id || '')
                       : (event.city_id || event.city || ''),
      venue_id:      getVendorId(event),
      vendor_id:     getVendorId(event),
      genre:         Array.isArray(event.genre) ? event.genre : (typeof event.genre === 'string' && event.genre.startsWith('[') ? JSON.parse(event.genre) : (event.genre ? [event.genre] : [])),
      event_type:    Array.isArray(event.category_ids) ? event.category_ids.map((c: any) => c?._id || c)
                       : Array.isArray(event.event_type) ? event.event_type
                       : (event.event_type ? [event.event_type] : []),
      date:          event.date         ? event.date.slice(0, 10) : (event.start_date ? event.start_date.slice(0, 10) : ''),
      end_date:      event.end_date      ? event.end_date.slice(0, 10) : '',
      is_multi_day:  event.is_multi_day  || false,
      is_recurring:  event.is_recurring  || false,
      recurrence_frequency: event.recurrence_frequency || 'weekly',
      recurrence_days: Array.isArray(event.recurrence_days) ? event.recurrence_days : [],
      start_time:    event.start_time   || '',
      end_time:      event.end_time     || '',
      description:   event.description  || event.about || '',
      address:       event.address      || '',
      latitude:      event.latitude != null ? String(event.latitude) : '',
      longitude:     event.longitude != null ? String(event.longitude) : '',
      poster_url:    event.poster_url   || '',
      landscape_url: event.landscape_url
        || (Array.isArray(event.event_layout_images) && event.event_layout_images[0] ? event.event_layout_images[0].image_url || event.event_layout_images[0] : '')
        || (Array.isArray(event.landscape_urls) ? event.landscape_urls[0] : '')
        || '',
      gallery_urls:  Array.isArray(event.gallery_images) && event.gallery_images.length
        ? [...event.gallery_images, '', '', '', ''].slice(0, 4)
        : ['', '', '', ''],
      ticketing_link: event.ticketing_link || '',
      capacity: event.capacity != null ? String(event.capacity) : '',
    };

    // Set form data BEFORE opening modal so it renders with data already in place
    setEventFormData(filled);
    setPosterFile(null); setLandscapeFile(null); setGalleryFiles([null, null, null, null]);
    setIsEditingEvent(true);
    setCreationStep(1);
    setSubmitError('');
    setIsPreviewing(false);
    setSelectedEvent(null);
    // Increment key to force the modal div to remount fresh (clears scroll position)
    setModalKey(k => k + 1);
    // Open modal last
    setIsCreatingEvent(true);
  };

  // ── Delete handler ─────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try { await deleteEventMutation.mutateAsync(eventId(deleteTarget)); }
    catch { /* error handled by mutation */ }
    finally { setIsDeleting(false); }
  };

  const _clubActionPending = user?.role === 'CLUB_ADMIN' && (searchParams.get('edit') || searchParams.get('focus') || searchParams.get('create') || isCreatingEvent || (selectedEvent && isPreviewing));
  return (
    <div className={`space-y-6 animate-in fade-in duration-700 ${_clubActionPending ? '[&>:not(.fixed)]:hidden' : ''}`}>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div className="space-y-1">
          <h2 className="text-3xl font-black text-white tracking-tight leading-none uppercase">
            Event <span className="text-primary neon-text">Management</span>
          </h2>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-bold uppercase tracking-[0.2em]">
            <Calendar className="w-3 h-3" />
            Manage and organize all your upcoming and past events
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* ✅ Export CSV — works with real _id */}
          <button onClick={exportData} className="px-5 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center gap-2">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          {/* FIXED: was directly opening the "feature a new event" action
              modal. Neeraj's feedback: this button should show the list of
              currently-featured events, not jump straight to featuring a
              new one — that action now lives inside the list panel itself. */}
          {user?.role !== 'EVENT_ADMIN' && (
            <button onClick={() => setIsViewingFeatured(true)} className="px-5 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center gap-2">
              <Star className="w-3.5 h-3.5" /> Featured
            </button>
          )}
          {/* ✅ Create Event */}
          <button
            onClick={() => { setEventFormData({ ...blankForm, vendor_id: ownVendor?._id || ownClub?._id || '', venue_id: ownVendor?._id || ownClub?._id || '', capacity: (ownVendor?.capacity || ownClub?.capacity) ? String(ownVendor?.capacity || ownClub?.capacity) : '', city: ownClubCityId || '', address: ownVendor?.address || ownClub?.address || '', latitude: (ownVendor?.latitude ?? ownClub?.latitude) != null ? String(ownVendor?.latitude ?? ownClub?.latitude) : '', longitude: (ownVendor?.longitude ?? ownClub?.longitude) != null ? String(ownVendor?.longitude ?? ownClub?.longitude) : '' }); setPosterFile(null); setLandscapeFile(null); setGalleryFiles([null, null, null, null]); setIsEditingEvent(false); setIsCreatingEvent(true); setCreationStep(1); setSubmitError(''); setModalKey(k => k + 1); }}
            className="px-6 py-3 rounded-2xl bg-gradient-to-br from-primary to-purple-600 text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Create Event
          </button>
        </div>
      </div>

      {/* Stats — all from real data */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4">
        {[
          { label: 'Total Events',    value: filteredEvents.length,                                                                                                      icon: Calendar,  color: 'text-blue-400',    bg: 'bg-blue-400/10'    },
          { label: 'Live & Upcoming', value: liveCount,                                                                                                                  icon: Zap,       color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
          { label: 'Total Attendance',value: totalAttendance.toLocaleString(),                                                                                           icon: Users,     color: 'text-purple-400',  bg: 'bg-purple-400/10'  },
          { label: 'Tickets Sold',    value: totalTicketsSold.toLocaleString(),                                                                                          icon: Ticket,    color: 'text-amber-400',   bg: 'bg-amber-400/10'   },
          { label: 'Cities',          value: [...new Set(pg.pageItems.map((e: any) => e.city).filter(Boolean))].length,                                               icon: MapPin,    color: 'text-pink-400',    bg: 'bg-pink-400/10'    },
          { label: 'Genres',          value: [...new Set(filteredEvents.flatMap((e: any) => Array.isArray(e.genre) ? e.genre : [e.genre]).filter(Boolean))].length,     icon: Activity,  color: 'text-amber-400',   bg: 'bg-amber-400/10'   },
          { label: 'Venues',          value: [...new Set(pg.pageItems.map((e: any) => getVendorId(e)).filter(Boolean))].length,                                       icon: Building2, color: 'text-cyan-400',    bg: 'bg-cyan-400/10'    },
          { label: 'Cancelled',       value: cancelledCount,                                                                                                             icon: XCircle,   color: 'text-red-400',     bg: 'bg-red-400/10'     },
        ].map((stat) => (
          <div key={stat.label} className="glass-card p-5 rounded-[2rem] border border-white/10 flex flex-col gap-3 hover:border-white/20 transition-all group">
            <div className={cn('w-10 h-10 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110', stat.bg)}>
              <stat.icon className={cn('w-5 h-5', stat.color)} />
            </div>
            <div>
              <p className="text-[8px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-1">{stat.label}</p>
              <p className="text-xl font-black text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Event List */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Event List</h3>
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input type="text" value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); resetPage(); }} placeholder="Search events…" className="w-full sm:w-64 bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-primary/50 placeholder:text-white/20" />
            </div>
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
              <button onClick={() => setViewMode('grid')}  className={cn('p-2 rounded-lg transition-all', viewMode === 'grid'  ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:text-white')}><LayoutIcon className="w-4 h-4" /></button>
              <button onClick={() => setViewMode('table')} className={cn('p-2 rounded-lg transition-all', viewMode === 'table' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:text-white')}><Database className="w-4 h-4" /></button>
            </div>
            <FilterDropdown
                value={sortField}
                onChange={handleSort}
                options={[
                  { label: 'Sort: Date', value: 'date' },
                  { label: 'Sort: Name', value: 'title' },
                  { label: 'Sort: City', value: 'city' },
                  { label: 'Sort: Status', value: 'status' },
                ]}
              />
            <FilterPanel>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">City</label>
                <FilterDropdown value={filterCity} onChange={setFilterCity} options={[{ label: 'All Cities', value: 'ALL' }, ...((cities?.slice().sort((a: any, b: any) => (a.city_name || '').localeCompare(b.city_name || '')) || []).map((c: any) => ({ label: c.city_name, value: c.city_name })))]} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Status</label>
                <FilterDropdown value={filterStatus} onChange={setFilterStatus} options={[{ label: 'All Status', value: 'ALL' }, { label: 'Active', value: 'ACTIVE' }, { label: 'Past', value: 'PAST' }, { label: 'Cancelled', value: 'CANCELLED' }]} />
              </div>
            </FilterPanel>
          </div>
        </div>

        {/* Duplicate "Pending Approval" widget removed — the dedicated
            Pending Events page already shows the exact same list, and
            having two copies risked them drifting out of sync. */}

        {/* Grid view */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              <div className="col-span-full py-12 text-center text-xs text-muted-foreground">Loading events…</div>
            ) : filteredEvents.length === 0 ? (
              <div className="col-span-full py-12 text-center text-xs text-muted-foreground">No events found.</div>
            ) : pg.pageItems.map((event: any) => (
              <motion.div
                key={eventId(event)} whileHover={{ y: -5 }}
                className="glass-card rounded-2xl border border-white/10 overflow-hidden group cursor-pointer"
                onClick={() => { setSelectedEvent(event); setIsPreviewing(true); }}
              >
                <div className="aspect-video relative overflow-hidden">
                  {event.landscape_urls?.[0] || event.poster_url ? (
                    <img src={eventImgUrl(event.landscape_urls?.[0] || event.poster_url)} alt={event.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                  ) : (
                    <div className="w-full h-full bg-white/5 flex items-center justify-center"><Calendar className="w-12 h-12 text-white/15" /></div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute top-4 right-4">
                    <span className={cn('text-[10px] px-2 py-1 rounded-full font-bold border backdrop-blur-md', statusColors[statusLabel(event)] || statusColors.ACTIVE)}>
                      {statusLabel(event)}
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <h4 className="text-lg font-bold text-white truncate group-hover:text-primary transition-colors">{event.title}</h4>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-1">
                      <Building2 className="w-3 h-3" />
                      {event.vendor_id?.name || getVendorName(getVendorId(event)) || event.city || '—'}
                    </div>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-primary" />
                      <span className="text-xs font-bold text-white">{new Date(event.date || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs font-bold text-white">{event.attendance || 0}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-white/5">
                    <div className="flex gap-2">
                      <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold text-muted-foreground uppercase truncate max-w-[100px]">
                        {Array.isArray(event.genre) ? event.genre[0] : (event.genre || '—')}
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold text-muted-foreground uppercase">{event.city || '—'}</span>
                    </div>
                    {/* ✅ Grid action buttons — edit + delete, both wired */}
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openEdit(event)} className="p-1.5 rounded-lg hover:bg-white/5 text-muted-foreground hover:text-white transition-all" title="Edit">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(event)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-all" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          /* Table view */
          <div className="glass-card rounded-2xl border border-white/10">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/5">
                    <th className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('title')}>
                      <div className="flex items-center gap-1.5">Event Name <SortIcon field="title" /></div>
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('city')}>
                      <div className="flex items-center gap-1.5">Host / Organizer <SortIcon field="city" /></div>
                    </th>

                    <th className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('date')}>
                      <div className="flex items-center gap-1.5">Date & Time <SortIcon field="date" /></div>
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('status')}>
                      <div className="flex items-center gap-1.5">Status <SortIcon field="status" /></div>
                    </th>
                    <th className="px-6 py-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoading ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-xs text-muted-foreground">Loading events…</td></tr>
                  ) : filteredEvents.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-xs text-muted-foreground">No events found.</td></tr>
                  ) : pg.pageItems.map((event: any) => (
                    <tr
                      key={eventId(event)}
                      className="group hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => { setSelectedEvent(event); setIsPreviewing(true); }}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 flex-shrink-0 bg-white/5 flex items-center justify-center">
                            {event.poster_url
                              ? <img src={(eventImgUrl(event.poster_url)) || null} alt="" className="w-full h-full object-cover" />
                              : <Calendar className="w-4 h-4 text-white/20" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold text-white group-hover:text-primary transition-colors">{event.title}</p>
                              {/* ✅ Point 4 — star mark for featured events */}
                              {Array.isArray(featuredEvents) && featuredEvents.some((fe: any) => String(eventId(fe)) === String(eventId(event))) && (
                                <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 shrink-0" title="Featured" />
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                                {Array.isArray(event.genre) ? event.genre.join(', ') : (event.genre || '—')}
                              </p>
                              {/* ✅ Point 4/11 — Recurring badge with days */}
                              {event.is_recurring && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-[8px] font-black text-purple-400 uppercase flex items-center gap-1">
                                  🔄 {event.recurrence_frequency || 'Recurring'}
                                  {Array.isArray(event.recurrence_days) && event.recurrence_days.length > 0 && (
                                    <span className="normal-case font-semibold">· Every {event.recurrence_days.join(', ')}</span>
                                  )}
                                </span>
                              )}
                              {/* ✅ Point 10 — Multi-day badge */}
                              {event.is_multi_day && event.end_date && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-500/30 text-[8px] font-black text-blue-400 uppercase">
                                  Multi-day
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-bold text-white">{event.vendor_id?.name || getVendorName(getVendorId(event)) || '—'}</p>
                        <p className="text-[10px] text-muted-foreground">{event.city || '—'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-bold text-white">{new Date(event.date || Date.now()).toLocaleDateString()}</p>
                        <p className="text-[10px] text-muted-foreground">{event.start_time || '—'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn('text-[10px] px-2 py-1 rounded-full font-bold border', statusColors[statusLabel(event)] || statusColors.ACTIVE)}>
                          {statusLabel(event)}
                        </span>
                      </td>
                      {/* ✅ Table actions — dropdown with preview / edit / analytics / delete */}
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActionsMenu
                          event={event}
                          onPreview={() => { setSelectedEvent(event); setIsPreviewing(true); }}
                          onEdit={() => openEdit(event)}
                          onDelete={() => setDeleteTarget(event)}
                          onAnalytics={() => setShowAnalytics(event)}
                          onCancel={() => { setCancelTarget(event); setCancelReason(''); }}
                          showAnalyticsBtn={true}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {/* FIXED (Normal Admin 3, Point 3): this whole footer was driven by
          a completely separate, unused currentPage/PAGE_SIZE=15 state —
          the actual table above renders from pg.pageItems (the
          usePagination hook, default page size 20), so clicking these
          Prev/Next/page-number buttons updated currentPage but had zero
          effect on what was actually displayed. "Showing 1-15" came from
          this dead PAGE_SIZE constant, unrelated to the real 20-per-page
          table. Now wired to pg's own state directly. */}
      {pg.totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-[10px] font-black text-white/30 uppercase tracking-widest">
            Showing {pg.startIndex + 1}–{pg.endIndex} of {pg.totalItems} events
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={pg.prevPage}
              disabled={!pg.hasPrev}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white hover:bg-white/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ← Prev
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: pg.totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === pg.totalPages || Math.abs(p - pg.page) <= 1)
                .reduce((acc: (number|string)[], p, i, arr) => {
                  if (i > 0 && (p as number) - (arr[i-1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) => p === '...' ? (
                  <span key={i} className="px-2 text-white/20 text-xs">…</span>
                ) : (
                  <button key={i} onClick={() => pg.setPage(p as number)}
                      className={cn('w-8 h-8 rounded-lg text-[11px] font-black transition-all', pg.page === p ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10')}>
                    {p}
                  </button>
                ))}
            </div>
            <button
              onClick={pg.nextPage}
              disabled={!pg.hasNext}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white hover:bg-white/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Spacer */}

      {/* ── Event Preview ─────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedEvent && isPreviewing && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => { setSelectedEvent(null); setIsPreviewing(false); if (user?.role === 'CLUB_ADMIN') navigate('/clubs'); }}
              className="fixed inset-0 bg-black/90 backdrop-blur-md z-[110]"
            />

            {/* Main preview card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 24 }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 lg:pr-[440px] pointer-events-none overflow-y-auto"
            >
              <div className="w-full max-w-2xl pointer-events-auto flex flex-col gap-0 rounded-[2.5rem] overflow-hidden border border-white/10 shadow-[0_0_120px_rgba(0,0,0,0.8)]">

                {/* ── Hero image — Point 8 fix: Cover left, Poster right ── */}
                <div className="relative flex" style={{ aspectRatio: '16/8' }}>
                  {/* Left: Cover/Landscape image — ✅ Point 8 fix: only show landscape, not poster */}
                  <div className="flex-1 relative overflow-hidden">
                    {(selectedEvent.landscape_urls?.[0] || selectedEvent.event_layout_images?.[0]?.image_url || selectedEvent.landscape_url) ? (
                      <img src={eventImgUrl(selectedEvent.landscape_urls?.[0] || selectedEvent.event_layout_images?.[0]?.image_url || selectedEvent.landscape_url)} alt={selectedEvent.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #1a0a2e 0%, #0d0d1a 50%, #1a0a10 100%)' }}>
                        <div className="text-center space-y-3 opacity-30">
                          <Calendar className="w-12 h-12 mx-auto text-primary" />
                          <p className="text-[9px] font-black uppercase tracking-widest text-white">No Cover</p>
                        </div>
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-[8px] font-black text-white/50 uppercase tracking-widest">Cover</div>
                  </div>
                  {/* Right: Main Poster */}
                  <div className="w-1/3 relative overflow-hidden border-l border-white/10">
                    {selectedEvent.poster_url ? (
                      <img src={eventImgUrl(selectedEvent.poster_url)} alt={selectedEvent.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0d0d1a 0%, #1a0a2e 100%)' }}>
                        <div className="text-center space-y-2 opacity-30">
                          <Calendar className="w-8 h-8 mx-auto text-primary" />
                          <p className="text-[8px] font-black uppercase tracking-widest text-white">No Poster</p>
                        </div>
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-[8px] font-black text-white/50 uppercase tracking-widest">Poster</div>
                  </div>
                  {/* Gradient overlay */}
                  <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.3) 40%, rgba(9,9,11,0.98) 100%)' }} />

                  {/* Top bar: status + close */}
                  <div className="absolute top-5 left-6 right-6 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={cn('px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border backdrop-blur-md', statusColors[statusLabel(selectedEvent)] || statusColors.ACTIVE)}>
                        {statusLabel(selectedEvent)}
                      </span>
                      {selectedEvent.city && (
                        <span className="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/20 backdrop-blur-md bg-black/30 text-white/70 flex items-center gap-1.5">
                          <MapPin className="w-3 h-3" />{typeof selectedEvent.city === 'object' ? selectedEvent.city?.city_name : selectedEvent.city}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => { setSelectedEvent(null); setIsPreviewing(false); if (user?.role === 'CLUB_ADMIN') navigate('/clubs'); }}
                      className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/70 transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bottom overlay: title + description */}
                  <div className="absolute bottom-0 left-0 right-0 p-7">
                    {/* Genre pills */}
                    {Array.isArray(selectedEvent.genre) && selectedEvent.genre.length > 0 && (
                      <div className="flex gap-2 mb-3 flex-wrap">
                        {selectedEvent.genre.slice(0, 3).map((g: string) => (
                          <span key={g} className="px-2.5 py-1 rounded-lg bg-primary/20 border border-primary/30 text-primary text-[9px] font-black uppercase tracking-widest backdrop-blur-sm">
                            {g}
                          </span>
                        ))}
                      </div>
                    )}
                    <h2 className="text-3xl font-black text-white uppercase tracking-tight leading-none">
                      {selectedEvent.title}
                    </h2>
                    {selectedEvent.description && (
                      <p className="text-sm text-white/50 mt-2 leading-relaxed line-clamp-2">
                        {selectedEvent.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* ── Info bar ── */}
                <div className="bg-[#0d0d12] border-t border-white/5 px-7 py-5 grid grid-cols-3 gap-4">
                  {[
                    {
                      icon: Calendar,
                      color: '#FF2D9A',
                      label: 'Date',
                      value: selectedEvent.date
                        ? selectedEvent.is_multi_day && selectedEvent.end_date
                          ? `${new Date(selectedEvent.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(selectedEvent.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                          : new Date(selectedEvent.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                        : 'Date not set',
                    },
                    {
                      icon: Clock,
                      color: '#2D9AFF',
                      label: 'Time',
                      value: selectedEvent.start_time
                        ? `${selectedEvent.start_time}${selectedEvent.end_time ? ` – ${selectedEvent.end_time}` : ''}`
                        : 'Time not set',
                    },
                    {
                      icon: Building2,
                      color: '#2DFF9A',
                      label: 'Venue',
                      value: getVendorName(getVendorId(selectedEvent)) || selectedEvent.venue_name || selectedEvent.city || '—',
                    },
                  ].map(({ icon: Icon, color, label, value }) => (
                    <div key={label} className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${color}18` }}>
                        <Icon className="w-4 h-4" style={{ color }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] font-black text-white/30 uppercase tracking-widest">{label}</p>
                        <p className="text-xs font-bold text-white truncate">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* ── Attendance + actions ── */}
                <div className="bg-[#0a0a0f] px-7 py-5 flex items-center justify-between gap-4 border-t border-white/5">
                  {/* Attendance chip */}
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                      <Users className="w-4 h-4 text-primary" />
                      <div>
                        <p className="text-[9px] text-white/30 font-black uppercase tracking-widest">RSVPs</p>
                        <p className="text-base font-black text-white leading-none">{selectedEvent.attendance ?? 0}</p>
                      </div>
                    </div>
                    {selectedEvent.ticketing_link && (
                      <a
                        href={selectedEvent.ticketing_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all"
                      >
                        <Ticket className="w-4 h-4" /> Tickets
                      </a>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => { setShowAnalytics(selectedEvent); }}
                      className="px-5 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all flex items-center gap-2"
                    >
                      <BarChart2 className="w-3.5 h-3.5" /> Stats
                    </button>
                    <button
                      onClick={() => { setIsPreviewing(false); openEdit(selectedEvent); }}
                      className="px-6 py-2.5 rounded-2xl bg-primary text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary/90 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit Event
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right sidebar preview */}
            <motion.div
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 right-0 w-full max-w-[420px] bg-[#08080c] z-[130] shadow-[0_0_100px_rgba(0,0,0,0.8)] border-l border-white/5 overflow-y-auto"
            >
              <EventProfilePreview
                eventData={selectedEvent}
                onClose={() => { setSelectedEvent(null); setIsPreviewing(false); }}
                hideCloseButton
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Featured Events list — the actual "Featured" tab content. Shows
          what's currently featured (with remaining days + city scope, or
          "All Cities" if unscoped), with Unfeature per row and a "+ Feature
          Event" button that opens the existing select-event/city/duration
          modal as an action from within this list, not as the entry point. */}
      <AnimatePresence>
        {isViewingFeatured && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card w-full max-w-2xl max-h-[80vh] rounded-3xl border border-white/10 overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Star className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-tight">Featured Events</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">{Array.isArray(featuredEvents) ? featuredEvents.length : 0} currently featured</p>
                  </div>
                </div>
                <button onClick={() => setIsViewingFeatured(false)} className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all text-muted-foreground hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {featuredLoading ? (
                  <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : !featuredEvents || featuredEvents.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Star className="w-8 h-8 text-white/10 mx-auto" />
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">No events currently featured</p>
                  </div>
                ) : (
                  featuredEvents.map((ev: any) => {
                    const daysLeft = ev.featured_until ? Math.max(0, Math.ceil((new Date(ev.featured_until).getTime() - Date.now()) / (24 * 60 * 60 * 1000))) : null;
                    return (
                      <div key={ev._id} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{ev.venue_name || ev.title}</p>
                          <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
                            <span>{ev.featured_city || 'All Cities'}</span>
                            <span>·</span>
                            <span>{daysLeft != null ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'No expiry'}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => unfeatureEventMutation.mutate(ev._id)}
                          disabled={unfeatureEventMutation.isPending}
                          className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/20 transition-all shrink-0 disabled:opacity-50"
                        >
                          Unfeature
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-6 border-t border-white/5 shrink-0">
                <button
                  onClick={() => { setIsViewingFeatured(false); setIsFeaturing(true); }}
                  className="w-full py-3.5 rounded-2xl bg-primary text-white text-[11px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center justify-center gap-2"
                >
                  <Star className="w-4 h-4" /> Feature an Event
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ✅ Feature Modal */}
      <FeatureEventModal
        isOpen={isFeaturing}
        onClose={() => setIsFeaturing(false)}
        cities={cities || []}
        events={events || []}
        onConfirm={async (data) => { await featureEventMutation.mutateAsync(data); setIsFeaturing(false); }}
        initialEventId={selectedEvent ? eventId(selectedEvent) : undefined}
        initialCity={selectedEvent?.city || 'ALL'}
      />

      {/* ✅ Analytics Modal — real data from event, no hardcoded values */}
      <AnimatePresence>
        {showAnalytics && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="glass-card w-full max-w-2xl rounded-3xl border border-white/10 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div>
                  <h3 className="text-lg font-black text-white tracking-tight uppercase">{showAnalytics.title}</h3>
                  <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest mt-1">Event Performance</p>
                </div>
                {/* ✅ Close analytics */}
                <button onClick={() => setShowAnalytics(null)} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors">
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 scrollbar-hide space-y-8">
                {/* Real stats from event document */}
                <div className="grid grid-cols-3 gap-6">
                  {[
                    { label: 'Tickets Sold', value: showAnalytics.tickets_sold ?? '—' },
                    { label: 'Attendance',   value: showAnalytics.attendance   ?? 0   },
                    { label: 'Capacity %',   value: showAnalytics.capacity
                        ? `${Math.round(((showAnalytics.attendance ?? 0) / showAnalytics.capacity) * 100)}%`
                        : '—' },
                  ].map((s) => (
                    <div key={s.label} className="bg-white/5 rounded-2xl p-4 border border-white/5">
                      <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1">{s.label}</p>
                      <p className="text-xl font-bold text-white">{s.value}</p>
                    </div>
                  ))}
                </div>

                {/* Genre breakdown from real event.genre[] */}
                {Array.isArray(showAnalytics.genre) && showAnalytics.genre.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Genres</h4>
                    <div className="flex flex-wrap gap-2">
                      {showAnalytics.genre.map((g: string) => (
                        <span key={g} className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary border border-primary/20 text-[10px] font-black uppercase tracking-widest">{g}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Event type breakdown */}
                {Array.isArray(showAnalytics.event_type) && showAnalytics.event_type.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Event Types</h4>
                    <div className="flex flex-wrap gap-2">
                      {showAnalytics.event_type.map((t: string) => (
                        <span key={t} className="px-3 py-1.5 rounded-xl bg-white/5 text-white/60 border border-white/10 text-[10px] font-black uppercase tracking-widest">{t}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Artists if present */}
                {Array.isArray(showAnalytics.artists) && showAnalytics.artists.length > 0 && (
                  <div>
                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Artists / Lineup</h4>
                    <div className="space-y-3">
                      {showAnalytics.artists.map((a: any, i: number) => (
                        <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/5">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-sm">
                            {a.name?.charAt(0) || '?'}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-white">{a.name}</p>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{a.title} {a.subtitle ? `• ${a.subtitle}` : ''}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Event details summary */}
                <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                  <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Event Details</h4>
                  {[
                    { label: 'Date',     value: showAnalytics.date        ? new Date(showAnalytics.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '—' },
                    { label: 'Time',     value: showAnalytics.start_time  ? `${showAnalytics.start_time}${showAnalytics.end_time ? ` – ${showAnalytics.end_time}` : ''}` : '—' },
                    { label: 'City',     value: showAnalytics.city        || '—' },
                    { label: 'Venue',    value: getVendorName(getVendorId(showAnalytics)) || showAnalytics.venue_name || '—' },
                    { label: 'Ticketing',value: showAnalytics.ticketing_link || 'No link provided' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between text-[11px]">
                      <span className="text-white/30 uppercase font-black tracking-widest">{label}</span>
                      <span className="text-white/70 font-medium truncate max-w-[200px]">{value}</span>
                    </div>
                  ))}
                </div>

                {showAnalytics.attendance == null && showAnalytics.tickets_sold == null && (
                  <div className="p-6 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex items-center gap-4">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                    <p className="text-[11px] text-amber-400/80 font-medium">Attendance and ticket data will appear here once the event has been updated with tracking information.</p>
                  </div>
                )}
              </div>
              <div className="p-8 bg-white/[0.02] border-t border-white/5 flex justify-between items-center">
                {/* ✅ Edit from analytics */}
                <button onClick={() => { setShowAnalytics(null); openEdit(showAnalytics); }} className="px-6 py-3 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all flex items-center gap-2">
                  <Edit2 className="w-4 h-4" /> Edit Event
                </button>
                <button onClick={() => setShowAnalytics(null)} className="px-8 py-3 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-[0.2em] hover:bg-white/10 transition-all text-white/90">
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ✅ Delete Confirmation Dialog */}
      <AnimatePresence>
        {deleteTarget && (
          <DeleteConfirmDialog
            event={deleteTarget}
            onConfirm={handleDelete}
            onCancel={() => setDeleteTarget(null)}
            isDeleting={isDeleting}
          />
        )}
      </AnimatePresence>

      {/* Cancel Event Dialog — requires a short reason, matching the
          decision to keep a record of why an event was cancelled. */}
      <AnimatePresence>
        {cancelTarget && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="glass-card w-full max-w-md rounded-3xl border border-amber-500/20 overflow-hidden shadow-2xl p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <Ban className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Cancel Event</h3>
                  <p className="text-[11px] text-muted-foreground uppercase font-bold tracking-widest">{cancelTarget.title || cancelTarget.venue_name}</p>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Reason for cancellation</label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="e.g. Venue unavailable, low ticket sales..."
                  className="w-full bg-[#09090B] border border-white/10 rounded-2xl px-5 py-4 text-sm text-white focus:outline-none focus:border-amber-500/50 transition-all resize-none placeholder:text-white/20"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setCancelTarget(null); setCancelReason(''); }} className="flex-1 px-6 py-3 rounded-2xl bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all">
                  Keep Event
                </button>
                <button
                  onClick={() => cancelEventMutation.mutate({ id: eventId(cancelTarget), reason: cancelReason })}
                  disabled={!cancelReason.trim() || cancelEventMutation.isPending}
                  className="flex-1 px-6 py-3 rounded-2xl bg-amber-500 text-white text-[11px] font-black uppercase tracking-widest hover:bg-amber-600 transition-all disabled:opacity-40"
                >
                  {cancelEventMutation.isPending ? 'Cancelling...' : 'Cancel Event'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Create / Edit Modal ──────────────────────────────────────────────── */}
      {isCreatingEvent && (
        <div key={modalKey} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card w-full max-w-3xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-10 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white tracking-tight leading-none uppercase">{isEditingEvent ? 'Edit Event' : 'Create New Event'}</h3>
                  <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.2em] mt-1">Step {creationStep} of 3</p>
                </div>
              </div>
              {/* ✅ Close modal */}
              <button onClick={() => { setIsCreatingEvent(false); setIsEditingEvent(false); setSubmitError(''); if (user?.role === 'CLUB_ADMIN') navigate('/clubs'); }} className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all text-muted-foreground hover:text-white">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar" id="modal-scroll-body">
              {/* Stepper */}
              <div className="flex items-center justify-between relative px-20">
                <div className="absolute left-20 right-20 top-6 h-1 bg-white/5 z-0 rounded-full" />
                <div className="absolute left-20 top-6 h-1 bg-gradient-to-r from-primary to-purple-600 z-0 transition-all duration-700 rounded-full shadow-[0_0_15px_rgba(255,45,154,0.3)]" style={{ width: `calc(${((creationStep - 1) / 2) * 100}%)` }} />
                {[1, 2, 3].map((step) => (
                  <div key={step} className="relative z-10 flex flex-col items-center gap-4">
                    <div className={cn('w-12 h-12 rounded-[20px] flex items-center justify-center text-sm font-black border-2 transition-all duration-500', creationStep >= step ? 'bg-primary border-primary text-white shadow-[0_0_20px_rgba(255,45,154,0.4)] scale-110' : 'bg-[#0A0A0F] border-white/10 text-white/20')}>
                      {creationStep > step ? <Check className="w-6 h-6" /> : step}
                    </div>
                    <span className={cn('text-[10px] uppercase font-black tracking-widest absolute -bottom-8 w-32 text-center transition-all duration-300', creationStep >= step ? 'text-primary neon-text' : 'text-white/20')}>
                      {step === 1 ? 'Details' : step === 2 ? 'Images' : 'Tickets'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-16">
                {/* Step 1 */}
                {creationStep === 1 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-10">
                    <FormSection title="Event Details" icon={<User className="w-4 h-4" />}>
                      <div className="space-y-8">
                        <RefinedField label="Event Title" name="title" value={eventFormData.title} onChange={(e: any) => setEventFormData({ ...eventFormData, title: e.target.value })} placeholder="Enter event title" icon={<Zap className="w-4 h-4" />} />
                        <RefinedField label="Capacity" name="capacity" type="number" value={eventFormData.capacity} onChange={(e: any) => setEventFormData({ ...eventFormData, capacity: e.target.value })} placeholder="Auto-filled from venue, or enter manually" icon={<Users className="w-4 h-4" />} />
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Event Description</label>
                          <textarea rows={4} value={eventFormData.description} onChange={(e) => setEventFormData({ ...eventFormData, description: e.target.value })} placeholder="Describe the aesthetic and soundscape…" className="w-full bg-[#09090B] border border-white/5 rounded-[32px] px-8 py-6 text-sm text-white focus:outline-none focus:border-primary/50 transition-all hover:border-white/10 resize-none placeholder:text-white/10" />
                        </div>
                      </div>
                    </FormSection>
                    <FormSection title="Location & Genres" icon={<MapPin className="w-4 h-4" />}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">City</label>
                          {isClubAdmin ? (
                            <div className="flex items-center gap-3 py-4 pl-6 pr-8 rounded-2xl text-sm bg-[#09090B] border border-white/5 text-white/60" title="Locked to your club">
                              <MapPin className="text-white/20 w-4 h-4 shrink-0" />
                              <span className="truncate">{ownClubCityName || 'Your club\'s city'}</span>
                              <Lock className="ml-auto text-white/15 w-3.5 h-3.5 shrink-0" />
                            </div>
                          ) : (
                            <SingleSelectDropdown value={eventFormData.city} onChange={(val) => setEventFormData({ ...eventFormData, city: val })} options={cities?.slice().sort((a: any, b: any) => (a.city_name || '').localeCompare(b.city_name || '')).map((c: any) => ({ label: c.city_name, value: c._id })) || []} placeholder="Select city" />
                          )}
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Vendor / Organizer</label>
                          <div className="relative">
                            {/* FIXED (Point 14): event organisers host events at
                                different partner clubs, not a venue of their own —
                                locking this to "your own account" put the
                                organiser's own (non-venue) address on every event.
                                Now they pick the actual club/venue here, same as
                                Super Admin/Normal Admin, and that selection also
                                seeds the Location section below with that club's
                                registered address (still editable there). */}
                            <SingleSelectDropdown
                              value={eventFormData.vendor_id || eventFormData.venue_id}
                              onChange={(vendorId) => {
                                const selectedVendor = vendorList.find((v: any) => (v._id || v.id) === vendorId);
                                setEventFormData({
                                  ...eventFormData,
                                  vendor_id: vendorId,
                                  venue_id: vendorId,
                                  capacity: selectedVendor?.capacity ? String(selectedVendor.capacity) : eventFormData.capacity,
                                  ...(isEventAdmin && selectedVendor ? {
                                    address: selectedVendor.address || eventFormData.address,
                                    latitude: selectedVendor.latitude ?? eventFormData.latitude,
                                    longitude: selectedVendor.longitude ?? eventFormData.longitude,
                                  } : {}),
                                });
                              }}
                              options={(user?.role === "CLUB_ADMIN" ? vendorList.filter((v: any) => (v._id || v.id) === user?.vendorId || v.name === user?.organisation) : isEventAdmin ? vendorList.filter((v: any) => v.vendor_type !== 'event_organizer') : vendorList).map((v: any) => ({ label: v.name, value: v._id || v.id }))}
                              placeholder="Select organiser / venue..."
                            />
                          </div>
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Genres <span className="text-white/20 normal-case tracking-normal"></span></label>
                          <MultiSelectDropdown options={genres?.map((g: any) => ({ label: g.name, value: g.name })) || []} value={eventFormData.genre} onChange={(val) => setEventFormData({ ...eventFormData, genre: val })} placeholder="Select genres" />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-1">Categories</label>
                          <MultiSelectDropdown options={eventTypes?.map((t: any) => ({ label: t.category_name, value: t._id })) || []} value={eventFormData.event_type} onChange={(val) => setEventFormData({ ...eventFormData, event_type: val })} placeholder="Select categories" />
                        </div>
                      </div>
                    </FormSection>
                    <FormSection title="Schedule" icon={<Clock className="w-4 h-4" />}>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                        <RefinedField label="Event Date"  name="date"       type="date" value={eventFormData.date}       onChange={(e: any) => setEventFormData({ ...eventFormData, date:       e.target.value })} icon={<Calendar className="w-4 h-4" />} />
                        {/* ✅ Point 10 — Multi-day toggle + End Date */}
                        <div className="flex items-center gap-3 px-1">
                          <button type="button"
                            onClick={() => setEventFormData({ ...eventFormData, is_multi_day: !eventFormData.is_multi_day, end_date: '' })}
                            className={cn('relative w-10 h-5 rounded-full transition-colors', eventFormData.is_multi_day ? 'bg-primary' : 'bg-white/10')}
                          >
                            <span className={cn('absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform', eventFormData.is_multi_day ? 'translate-x-5' : 'translate-x-0.5')} />
                          </button>
                          <span className="text-[11px] font-bold text-white/40 uppercase tracking-widest">Multi-day Event</span>
                        </div>
                        {eventFormData.is_multi_day && (
                          <RefinedField label="End Date" name="end_date" type="date" value={eventFormData.end_date} onChange={(e: any) => setEventFormData({ ...eventFormData, end_date: e.target.value })} icon={<Calendar className="w-4 h-4" />} />
                        )}
                        <RefinedField label="Start Time"  name="start_time" type="time" value={eventFormData.start_time} onChange={(e: any) => setEventFormData({ ...eventFormData, start_time: e.target.value })} icon={<Clock className="w-4 h-4" />} />
                        <RefinedField label="End Time"    name="end_time"   type="time" value={eventFormData.end_time}   onChange={(e: any) => setEventFormData({ ...eventFormData, end_time:   e.target.value })} icon={<Clock className="w-4 h-4" />} />
                        {/* ✅ Point 11 — Recurring Event */}
                        <div className="flex items-center gap-3 px-1 pt-2">
                          <button type="button"
                            onClick={() => setEventFormData({ ...eventFormData, is_recurring: !eventFormData.is_recurring })}
                            className={cn('relative w-10 h-5 rounded-full transition-colors', eventFormData.is_recurring ? 'bg-primary' : 'bg-white/10')}
                          >
                            <span className={cn('absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform', eventFormData.is_recurring ? 'translate-x-5' : 'translate-x-0.5')} />
                          </button>
                          <span className="text-[11px] font-bold text-white/40 uppercase tracking-widest">Recurring Event</span>
                        </div>
                        {eventFormData.is_recurring && (
                          <div className="space-y-3 p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                            <div className="space-y-2">
                              <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">Frequency</label>
                              <div className="flex flex-wrap gap-2">
                                {['daily', 'weekly', 'monthly'].map(f => (
                                  <button key={f} type="button"
                                    onClick={() => setEventFormData({ ...eventFormData, recurrence_frequency: f })}
                                    className={cn('px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all border',
                                      eventFormData.recurrence_frequency === f
                                        ? 'bg-primary/20 border-primary/40 text-primary'
                                        : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'
                                    )}
                                  >{f}</button>
                                ))}
                              </div>
                            </div>
                            {(eventFormData.recurrence_frequency === 'weekly' || eventFormData.recurrence_frequency === 'monthly') && (
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-white/30 uppercase tracking-widest">Repeat on</label>
                                <div className="flex gap-2 flex-wrap">
                                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                                    <button key={day} type="button"
                                      onClick={() => {
                                        const days = eventFormData.recurrence_days || [];
                                        setEventFormData({ ...eventFormData, recurrence_days: days.includes(day) ? days.filter((d: string) => d !== day) : [...days, day] });
                                      }}
                                      className={cn('w-10 h-10 rounded-xl text-[11px] font-black transition-all border',
                                        (eventFormData.recurrence_days || []).includes(day)
                                          ? 'bg-primary/20 border-primary/40 text-primary'
                                          : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'
                                      )}
                                    >{day}</button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </FormSection>
                    {/* Feature request: Club/Event Admins no longer
                        pick a location per event — it's auto-inherited
                        from their own Club's registered address (set at
                        onboarding/claim time). Only Super Admin/Normal
                        Admin keep the map picker, so they can still move
                        an event elsewhere if a club needs to relocate. */}
                    {isClubAdmin ? (
                      <FormSection title="Location" icon={<MapPin className="w-4 h-4" />}>
                        <div className="flex items-center gap-3 py-4 pl-6 pr-8 rounded-2xl text-sm bg-[#09090B] border border-white/5 text-white/60" title="Set from your club's registered address">
                          <MapPin className="text-white/20 w-4 h-4 shrink-0" />
                          <span className="truncate">{(ownVendor?.address || ownClub?.address) || "Your club's address"}</span>
                          <Lock className="ml-auto text-white/15 w-3.5 h-3.5 shrink-0" />
                        </div>
                      </FormSection>
                    ) : (
                      <FormSection title="Location" icon={<MapPin className="w-4 h-4" />}>
                        {/* FIXED (Point 14): was also locked for EVENT_ADMIN to
                            their own organisation's address — now editable, and
                            pre-filled from whichever club is picked above since
                            event organisers host at different venues, not one
                            of their own. */}
                        <LocationPicker
                          value={{ address: eventFormData.address, latitude: eventFormData.latitude, longitude: eventFormData.longitude }}
                          onChange={(loc) => setEventFormData({ ...eventFormData, address: loc.address, latitude: loc.latitude, longitude: loc.longitude })}
                          placeholder="Search address or place..."
                        />
                      </FormSection>
                    )}
                  </motion.div>
                )}

                {/* Step 2 */}
                {creationStep === 2 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-12">
                    <FormSection title="Event Media" icon={<Image className="w-4 h-4" />}>
                      <div className="space-y-10">
                        <ImageUploadZone label="Main Banner (Landscape)" hint="Recommended: 1920×820 JPG/PNG" value={eventFormData.landscape_url} onChange={(url) => setEventFormData((prev: any) => ({ ...prev, landscape_url: url }))} onFileChange={setLandscapeFile} aspect="aspect-[21/9]" />
                        <div className="grid grid-cols-1 gap-10">
                          <ImageUploadZone label="Main Poster (Portrait)" hint="Recommended: 1080×1350 · Optional" value={eventFormData.poster_url} onChange={(url) => setEventFormData((prev: any) => ({ ...prev, poster_url: url }))} onFileChange={setPosterFile} aspect="aspect-[4/5]" />
                          {/* Point 15: Gallery Preview removed from Event Creation/Edit "for now" — */}
                          {/* agreed with Neeraj, revisit on a future update. GalleryUploadZone itself, */}
                          {/* eventFormData.gallery_urls, and buildEventFormData's gallery handling */}
                          {/* are left intact so existing events with gallery data keep working. */}
                        </div>
                      </div>
                    </FormSection>
                  </motion.div>
                )}

                {/* Step 3 */}
                {creationStep === 3 && (
                  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-10">
                    <FormSection title="Tickets & Access" icon={<Shield className="w-4 h-4" />}>
                      <div className="space-y-8">
                        <RefinedField label="Ticket Link" name="ticketing_link" value={eventFormData.ticketing_link} onChange={(e: any) => setEventFormData({ ...eventFormData, ticketing_link: e.target.value })} placeholder="https://insider.in/events/your-event" icon={<LinkIcon className="w-4 h-4" />} />
                        <div className="p-10 rounded-[40px] bg-primary/[0.03] border border-primary/20 space-y-6">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="text-lg font-black text-white tracking-tight uppercase">Smart Ticketing</h4>
                              <p className="text-[10px] text-primary font-bold uppercase tracking-widest mt-1">Native Checkout</p>
                            </div>
                            <div className="px-5 py-2 rounded-full bg-primary/20 border border-primary/30 text-primary text-[9px] font-black uppercase tracking-widest">Coming Soon</div>
                          </div>
                          <p className="text-white/40 text-xs font-medium leading-relaxed max-w-lg">Enable native checkout to allow users to purchase tickets directly in-app.</p>
                        </div>
                      </div>
                    </FormSection>
                    <FormSection title="Final Verification" icon={<CheckCircle2 className="w-4 h-4" />}>
                      <div className="flex items-start gap-4 p-8 rounded-[32px] bg-white/[0.02] border border-white/5">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                          <Info className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">Review your listing details carefully.</p>
                          <p className="text-[10px] text-white/40 font-medium uppercase tracking-wider mt-1">Once published, some details may require moderator approval to change.</p>
                          <div className="mt-4 space-y-1 text-[11px] text-white/50">
                            <p><span className="text-white/30">Title:</span> {eventFormData.title || '—'}</p>
                            <p><span className="text-white/30">Venue:</span> {getVendorName(eventFormData.vendor_id) || '—'}</p>
                            <p><span className="text-white/30">City:</span>  {eventFormData.city  || '—'}</p>
                            <p><span className="text-white/30">Date:</span>  {eventFormData.date  || '—'}</p>
                            <p><span className="text-white/30">Genres:</span> {eventFormData.genre?.join(', ') || '—'}</p>
                            <p><span className="text-white/30">Poster:</span>  {eventFormData.poster_url   ? '✓ Uploaded' : '✗ Missing'}</p>
                            <p><span className="text-white/30">Banner:</span>  {eventFormData.landscape_url ? '✓ Uploaded' : '✗ Missing'}</p>
                          </div>
                        </div>
                      </div>
                    </FormSection>
                    {submitError && (
                      <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold flex items-center gap-3">
                        <AlertTriangle className="w-4 h-4 shrink-0" /> {submitError}
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-10 border-t border-white/5 bg-white/[0.02] flex items-center justify-between">
              <button
                onClick={() => creationStep > 1 ? setCreationStep(creationStep - 1) : (setIsCreatingEvent(false), setIsEditingEvent(false), user?.role === 'CLUB_ADMIN' && navigate('/clubs'))}
                className="px-10 py-5 rounded-[24px] bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-[0.2em] text-white/60 hover:text-white hover:bg-white/10 transition-all flex items-center gap-3"
              >
                <ChevronLeft className="w-4 h-4" />
                {creationStep === 1 ? 'Cancel' : 'Previous'}
              </button>
              <button
                disabled={isSubmitting}
                onClick={() => creationStep < 3 ? setCreationStep(creationStep + 1) : handleSubmit()}
                className="px-12 py-5 rounded-[24px] bg-primary text-white text-[11px] font-black uppercase tracking-[0.2em] shadow-[0_0_30px_rgba(255,45,154,0.3)] hover:bg-primary/90 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3 group disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
              >
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                ) : creationStep === 3 ? (
                  <>{isEditingEvent ? 'Save Changes' : 'Publish Event'}<ChevronRight className="w-4 h-4" /></>
                ) : (
                  <>Next Step <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}