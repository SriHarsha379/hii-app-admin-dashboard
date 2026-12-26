import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Check,
  X,
  Loader2,
  Calendar,
  MapPin,
  Building2,
  Clock,
  Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import EventProfilePreview from '../components/EventProfilePreview';

import { API_BASE } from '../lib/apiConfig';

// Events created by CLUB_ADMIN / EVENT_ADMIN accounts are saved with
// status: 'PENDING' and is_active: false (see admin eventController.js's
// createEvent). The app's own feed only ever shows is_active: true events,
// so a pending event is invisible to end users until a Super Admin acts
// here. The backend approve/reject logic (GET /event/pending,
// POST /event/approve/:id) already existed — there was simply no screen
// anywhere in the dashboard that called it, so pending events piled up
// with no way to approve them.
export default function PendingEvents() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [actingId, setActingId] = useState<string | null>(null);
  // FIXED (Point 4): there was no way to see the full event — gallery,
  // about text, lineup, ticket info — before deciding to approve or
  // reject it; only the few summary fields shown in this list. Reuses
  // EventProfilePreview, the same drawer already wired up in Clubs.tsx.
  const [previewEvent, setPreviewEvent] = useState<any>(null);

  const { data: pending, isLoading } = useQuery({
    queryKey: ['pending-events'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/event/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      return Array.isArray(json.data) ? json.data : [];
    },
  });

  const actMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) => {
      const res = await fetch(`${API_BASE}/event/approve/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) throw new Error(json?.message || `Failed to ${action} event`);
      return json;
    },
    onMutate: ({ id }) => setActingId(id),
    onSuccess: (_data, { action }) => {
      queryClient.invalidateQueries({ queryKey: ['pending-events'] });
      queryClient.invalidateQueries({ queryKey: ['events', 'admin-list'] });
      success(action === 'approve' ? 'Event approved' : 'Event rejected', 'The event list has been updated.');
      setActingId(null);
    },
    onError: (err: any) => {
      toastError('Action failed', err.message || 'Something went wrong');
      setActingId(null);
    },
  });

  const list = Array.isArray(pending) ? pending : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div>
        <h2 className="text-xl font-black text-white tracking-tight uppercase">
          Pending <span className="text-primary neon-text">Events</span>
        </h2>
        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-1">
          Events submitted by club & event admins, awaiting approval before they appear in the app
        </p>
      </div>

      {isLoading ? (
        <div className="glass-card rounded-2xl p-16 flex justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : list.length === 0 ? (
        <div className="glass-card rounded-2xl p-16 text-center space-y-3">
          <Calendar className="w-10 h-10 text-white/10 mx-auto" />
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">No pending events</p>
          <p className="text-xs text-white/30">Events submitted by club or event admins will show up here for approval.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((e: any) => (
            <div key={e._id} className="glass-card rounded-2xl border border-white/10 overflow-hidden">
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-black text-white truncate">{e.venue_name || e.title || 'Untitled event'}</p>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold uppercase tracking-widest shrink-0">Pending</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-[11px] text-white/40 font-medium">
                      <span className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {e.vendor_id?.name || 'Unknown venue'}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {e.city_id?.city_name || e.city || 'Not set'}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {e.start_date ? new Date(e.start_date).toLocaleDateString() : '—'}</span>
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Submitted {e.createdAt ? new Date(e.createdAt).toLocaleDateString() : '—'}</span>
                    </div>
                    {Array.isArray(e.category_ids) && e.category_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {e.category_ids.map((c: any) => (
                          <span key={c._id || c} className="px-2 py-0.5 rounded bg-white/5 text-white/50 text-[8px] font-black uppercase border border-white/10">
                            {c.category_name || c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setPreviewEvent(e)}
                    className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 hover:bg-white/10 hover:text-white transition-all flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                  <button
                    onClick={() => { if (confirm(`Reject "${e.venue_name || e.title}"? This cannot be undone.`)) actMutation.mutate({ id: e._id, action: 'reject' }); }}
                    disabled={actingId === e._id}
                    className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-[10px] font-black uppercase tracking-widest text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {actingId === e._id && actMutation.variables?.action === 'reject'
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <X className="w-3.5 h-3.5" />} Reject
                  </button>
                  <button
                    onClick={() => actMutation.mutate({ id: e._id, action: 'approve' })}
                    disabled={actingId === e._id}
                    className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase tracking-widest text-emerald-400 hover:bg-emerald-500/20 transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {actingId === e._id && actMutation.variables?.action === 'approve'
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Check className="w-3.5 h-3.5" />} Approve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {previewEvent && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 z-[170]"
              onClick={() => setPreviewEvent(null)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 right-0 w-full max-w-[420px] bg-[#08080c] z-[180] shadow-[0_0_100px_rgba(0,0,0,0.8)] border-l border-white/5 overflow-y-auto"
            >
              <EventProfilePreview
                eventData={previewEvent}
                onClose={() => setPreviewEvent(null)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
