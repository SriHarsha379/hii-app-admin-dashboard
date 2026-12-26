import { useSearchParams } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { 
  Search, 
  Filter, 
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquarePlus,
  Flag,
  RefreshCw,
  Reply,
  Trash2,
  Download,
  ArrowUp,
  ArrowDown,
  ArrowUpDown
} from 'lucide-react';
import { cn, apiErrorMessage } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

import { API_BASE } from '../lib/apiConfig';
const priorityColors: any = {
  'HIGH': 'bg-red-500/10 text-red-400 border-red-500/20',
  'MEDIUM': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'LOW': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

const statusColors: any = {
  'OPEN': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  'PENDING': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'RESOLVED': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  'CLOSED': 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
};

export default function SupportActivity() {
  const { token } = useAuth();
  // ?tab=complaints (from a notification) opens that tab directly.
  const [searchParams] = useSearchParams();
  // Requests are shown in separate sections by sender (client request):
  // app members, clubs and event organisers - each with its own categories.
  const [reqSource, setReqSource] = useState<'member' | 'club' | 'organiser'>(
    (['member', 'club', 'organiser'].includes(searchParams.get('source') || '') ? searchParams.get('source') : 'member') as any);
  const [reqCategory, setReqCategory] = useState('');
  useEffect(() => {
    const src = searchParams.get('source');
    if (src === 'member' || src === 'club' || src === 'organiser') { setReqSource(src); setReqCategory(''); }
  }, [searchParams]);
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'complaints' ? 'complaints' : 'requests');
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'complaints' || tab === 'requests') setActiveTab(tab);
  }, [searchParams]);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  // FIXED: this Filter button had no onClick at all — the only way to
  // set statusFilter was clicking a specific KPI card, which only offers
  // 2 of the 4 real statuses. This gives direct access to all of them.
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [responseMessage, setResponseMessage] = useState('');
  const [sortField, setSortField] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const queryClient = useQueryClient();

  // Maps this page's UI-level status labels (used for the Close/Resolve
  // buttons and the color-coded badges) to each backend model's own status
  // enum, since ReportProblem and UserReport don't share one.
  const uiToBackendStatus = (type: 'requests' | 'complaints', uiStatus: string) => {
    if (type === 'requests') {
      // ReportProblem: Pending | Inprogress | Resolve | Closed
      if (uiStatus === 'RESOLVED') return 'Resolve';
      if (uiStatus === 'CLOSED') return 'Closed';
      return 'Pending';
    }
    // UserReport: Pending | Reviewed | Resolved | Rejected
    if (uiStatus === 'RESOLVED') return 'Resolved';
    if (uiStatus === 'CLOSED') return 'Rejected';
    return 'Pending';
  };

  const backendToUiStatus = (type: 'requests' | 'complaints', backendStatus: string) => {
    if (type === 'requests') {
      const map: Record<string, string> = { Pending: 'PENDING', Inprogress: 'OPEN', Resolve: 'RESOLVED', Closed: 'CLOSED' };
      return map[backendStatus] || 'PENDING';
    }
    const map: Record<string, string> = { Pending: 'PENDING', Reviewed: 'OPEN', Resolved: 'RESOLVED', Rejected: 'CLOSED' };
    return map[backendStatus] || 'PENDING';
  };

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, type, status }: { id: string, type: 'requests' | 'complaints', status: string }) => {
      const backendStatus = uiToBackendStatus(type, status);

      // NOTE: was PATCHing `${API_BASE}/${type}/${id}` — a route that never
      // existed on the backend for either type. Each type has its own real
      // endpoint and payload shape.
      const res = type === 'requests'
        ? await fetch(`${API_BASE}/support-requests/update_status/${id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ status: backendStatus, admin_reply: responseMessage }),
          })
        : await fetch(`${API_BASE}/users/update_report_status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ report_id: id, status: backendStatus, admin_note: responseMessage }),
          });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(apiErrorMessage(json, 'Failed to update status'));
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setSelectedItem(null);
      setResponseMessage('');
    }
  });

  // Point 6: delete a resolved/closed support request. Backend enforces
  // the Resolve/Closed-only restriction — this mutation just surfaces
  // whatever error it returns if that check fails.
  // Point 12: delete a resolved/rejected user complaint. Backend
  // enforces the same restriction as deleteRequestMutation above — this
  // mutation just surfaces whatever error it returns if that check fails.
  const deleteComplaintMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/users/delete_report/${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || 'Failed to delete complaint');
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setSelectedItem(null);
    },
    onError: (err: any) => {
      alert(err.message || 'Something went wrong');
    },
  });

  const deleteRequestMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/support-requests/delete/${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || 'Failed to delete request');
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      setSelectedItem(null);
    },
    onError: (err: any) => {
      alert(err.message || 'Failed to delete request');
    },
  });

  const { data: requests, isLoading: requestsLoading } = useQuery({
    queryKey: ['requests', reqSource, reqCategory],
    queryFn: async () => {
      // NOTE: was hitting the bare `${API_BASE}/requests` — no matching
      // backend route existed, so this tab always showed nothing even
      // though users had real "Report a Problem" tickets sitting in the
      // database. Real endpoint is `/support-requests/get_all`, and the raw
      // ReportProblem documents are normalized here into the shape this
      // page's UI expects (it has no native "subject"/"priority" fields).
      const qs = new URLSearchParams({ source: reqSource, ...(reqCategory ? { category: reqCategory } : {}) });
      const res = await fetch(`${API_BASE}/support-requests/get_all?${qs}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      const list = json.data?.requests ?? [];
      return list.map((r: any) => ({
        id: r._id,
        username: r.sender_name || r.user_id?.name || r.user_id?.email || 'Unknown user',
        category: r.category || 'Other',
        subject: r.description ? (r.description.length > 60 ? `${r.description.slice(0, 60)}…` : r.description) : 'Reported problem',
        message: r.description || '',
        priority: r.priority?.toUpperCase() || 'MEDIUM',
        status: backendToUiStatus('requests', r.status),
        created_at: r.createdAt,
        updatedAt: r.updatedAt,
        admin_reply: r.admin_reply || '',
      }));
    }
  });

  const { data: supportCategories } = useQuery({
    queryKey: ['support-categories-all'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/support-requests/categories`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      return (json.data || {}) as Record<string, string[]>;
    },
  });

  const { data: complaints, isLoading: complaintsLoading } = useQuery({
    queryKey: ['complaints'],
    queryFn: async () => {
      // NOTE: was hitting the bare `${API_BASE}/complaints` — same issue.
      // "Complaints" are user-reports-user records, which already have a
      // real admin endpoint (built for the Users page fix) at
      // `/users/get_all_user_reports`.
      const res = await fetch(`${API_BASE}/users/get_all_user_reports`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      const list = json.data?.reports ?? [];
      return list.map((r: any) => ({
        id: r._id,
        username: r.reported_by?.name || r.reported_by?.email || 'Unknown user',
        subject: `Reported user: ${r.reported_user?.name || r.reported_user?.email || 'Unknown'}${r.reason ? ` — ${r.reason}` : ''}`,
        message: r.description || r.reason || '',
        priority: r.severity?.toUpperCase() || 'MEDIUM',
        status: backendToUiStatus('complaints', r.status),
        created_at: r.createdAt,
        updatedAt: r.updatedAt,
        admin_reply: r.admin_note || '',
      }));
    }
  });

  const currentData = activeTab === 'requests' ? requests : complaints;
  const isLoading = activeTab === 'requests' ? requestsLoading : complaintsLoading;

  const filteredData = (Array.isArray(currentData) ? currentData : [])?.filter((item: any) => {
    const matchesSearch = item.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           item.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           item.message?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = !statusFilter
      || (statusFilter === 'UNRESOLVED' ? (item.status !== 'RESOLVED' && item.status !== 'CLOSED') : item.status === statusFilter);
    return matchesSearch && matchesStatus;
  }).sort((a: any, b: any) => {
    let aValue = a[sortField];
    let bValue = b[sortField];

    if (sortField === 'created_at') {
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

  const exportData = () => {
    const headers = ['User', 'Subject', 'Priority', 'Status', 'Date'];
    const rows = filteredData.map((item: any) => [
      `"${item.username || ''}"`, `"${item.subject || ''}"`, `"${item.priority || 'MEDIUM'}"`,
      `"${item.status || 'OPEN'}"`, `"${item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}"`,
    ]);
    const csv  = [headers.join(','), ...rows.map((r: string[]) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-xl font-bold text-white tracking-tight">Support & Requests</h2>
        <div className="flex items-center gap-3">
          <button onClick={exportData} className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold hover:bg-white/10 transition-all flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export Data
          </button>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
            <button
              onClick={() => setActiveTab('requests')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider",
                activeTab === 'requests' ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              Requests
            </button>
            <button
              onClick={() => setActiveTab('complaints')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-[10px] font-bold transition-all uppercase tracking-wider",
                activeTab === 'complaints' ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted-foreground hover:text-white"
              )}
            >
              Complaints
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {(activeTab === 'requests' || activeTab === 'complaints') && (
          <motion.div
            key="support"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {activeTab === 'requests' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {([['member', 'Members'], ['club', 'Clubs'], ['organiser', 'Event organisers']] as const).map(([key, label]) => (
                    <button key={key} type="button" onClick={() => { setReqSource(key); setReqCategory(''); }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${reqSource === key ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-card border border-border/40 text-muted-foreground hover:text-white'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {['', ...((supportCategories && supportCategories[reqSource]) || [])].map((c) => (
                    <button key={c || 'all'} type="button" onClick={() => setReqCategory(c)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${reqCategory === c ? 'border-primary text-primary' : 'border-border/40 text-muted-foreground hover:text-white'}`}>
                      {c || 'All categories'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* Stats — was showing item.length for "Open"/"Pending" (i.e. ALL
                requests/complaints regardless of status, not just open/pending
                ones), and Avg. Response Time / Resolution Rate were hardcoded
                fake values ("2.4h", "94%") that never reflected real data.
                Now computed for real, and every card is clickable — clicking
                switches to the relevant tab and filters the list below to
                match, so the numbers on top and the rows on bottom always agree. */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {(() => {
                const reqList = Array.isArray(requests) ? requests : [];
                const compList = Array.isArray(complaints) ? complaints : [];
                const openRequests = reqList.filter((r: any) => r.status !== 'RESOLVED' && r.status !== 'CLOSED').length;
                const pendingComplaints = compList.filter((c: any) => c.status === 'PENDING').length;

                const allClosed = [...reqList, ...compList].filter((i: any) => i.status === 'RESOLVED' || i.status === 'CLOSED');
                const resolutionRate = (reqList.length + compList.length) > 0
                  ? Math.round((allClosed.length / (reqList.length + compList.length)) * 100)
                  : 0;

                const resolvedWithTimes = allClosed.filter((i: any) => i.created_at && i.updatedAt);
                const avgResolveMs = resolvedWithTimes.length > 0
                  ? resolvedWithTimes.reduce((sum: number, i: any) => sum + (new Date(i.updatedAt).getTime() - new Date(i.created_at).getTime()), 0) / resolvedWithTimes.length
                  : null;
                const avgResolveLabel = avgResolveMs === null ? '—' : avgResolveMs < 3600000
                  ? `${Math.round(avgResolveMs / 60000)}m`
                  : `${(avgResolveMs / 3600000).toFixed(1)}h`;

                return [
                  {
                    label: 'Open Requests', value: openRequests, icon: MessageSquarePlus, color: 'text-blue-400', bg: 'bg-blue-400/10',
                    onClick: () => { setActiveTab('requests'); setStatusFilter('UNRESOLVED'); },
                  },
                  {
                    label: 'Pending Complaints', value: pendingComplaints, icon: Flag, color: 'text-red-400', bg: 'bg-red-400/10',
                    onClick: () => { setActiveTab('complaints'); setStatusFilter('PENDING'); },
                  },
                  {
                    label: 'Avg. Time to Resolve', value: avgResolveLabel, icon: Clock, color: 'text-emerald-400', bg: 'bg-emerald-400/10',
                    onClick: null, // computed average, not tied to one filterable status
                  },
                  {
                    label: 'Resolution Rate', value: `${resolutionRate}%`, icon: CheckCircle2, color: 'text-purple-400', bg: 'bg-purple-400/10',
                    onClick: () => { setActiveTab('requests'); setStatusFilter('RESOLVED'); },
                  },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    onClick={stat.onClick || undefined}
                    disabled={!stat.onClick}
                    className={cn(
                      "glass-card p-6 rounded-2xl border border-white/10 flex items-center gap-4 text-left transition-all",
                      stat.onClick ? "hover:border-primary/40 hover:bg-white/[0.04] cursor-pointer" : "cursor-default"
                    )}
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", stat.bg)}>
                      <stat.icon className={cn("w-6 h-6", stat.color)} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                      <p className="text-2xl font-bold text-white">{stat.value}</p>
                    </div>
                  </button>
                ));
              })()}
            </div>

            {statusFilter && (
              <div className="flex items-center gap-2 text-xs text-white/50">
                <span>Filtered by status: <span className="text-white font-bold">{statusFilter === 'UNRESOLVED' ? 'Open (not resolved)' : statusFilter}</span></span>
                <button onClick={() => setStatusFilter(null)} className="text-primary hover:underline font-bold">Clear</button>
              </div>
            )}

            {/* Table */}
            <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
              <div className="p-6 border-b border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {activeTab === 'requests' ? 'User Requests' : 'User Complaints'}
                </h3>
                <div className="flex items-center gap-2 w-full sm:w-auto relative">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search..."
                      className="w-full sm:w-64 bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                    />
                  </div>
                  <button
                    onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
                    className="relative p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
                  >
                    <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                    {statusFilter && statusFilter !== 'UNRESOLVED' && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </button>
                  {isFilterMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setIsFilterMenuOpen(false)} />
                      <div className="absolute right-6 top-24 z-20 w-44 rounded-2xl bg-[#0B0B0F] border border-white/10 shadow-2xl overflow-hidden">
                        {/* Point 13: explicit "All Status" entry — previously the
                            only way to see everything again was the separate
                            "Clear Filter" button below, which isn't obviously
                            the same thing as a status option to someone
                            scanning this list. */}
                        <button
                          onClick={() => { setStatusFilter(null); setIsFilterMenuOpen(false); }}
                          className={cn(
                            "w-full flex items-center justify-between px-5 py-3 text-xs font-bold uppercase tracking-wider transition-all",
                            !statusFilter ? "text-primary bg-primary/5" : "text-white/60 hover:bg-white/5 hover:text-white"
                          )}
                        >
                          All Status
                        </button>
                        {['OPEN', 'PENDING', 'RESOLVED', 'CLOSED'].map((s) => (
                          <button
                            key={s}
                            onClick={() => { setStatusFilter(s); setIsFilterMenuOpen(false); }}
                            className={cn(
                              "w-full flex items-center justify-between px-5 py-3 text-xs font-bold uppercase tracking-wider transition-all",
                              statusFilter === s ? "text-primary bg-primary/5" : "text-white/60 hover:bg-white/5 hover:text-white"
                            )}
                          >
                            {s}
                          </button>
                        ))}
                        <button
                          onClick={() => { setStatusFilter(null); setIsFilterMenuOpen(false); }}
                          className="w-full px-5 py-3 text-xs font-bold uppercase tracking-wider text-white/30 hover:bg-white/5 hover:text-white/60 transition-all border-t border-white/5"
                        >
                          Clear Filter
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-white/5 border-b border-white/5">
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('username')}>
                        <div className="flex items-center gap-1.5">User <SortIcon field="username" /></div>
                      </th>
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Subject</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('priority')}>
                        <div className="flex items-center gap-1.5">Priority <SortIcon field="priority" /></div>
                      </th>
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('status')}>
                        <div className="flex items-center gap-1.5">Status <SortIcon field="status" /></div>
                      </th>
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest cursor-pointer select-none hover:text-white transition-colors" onClick={() => handleSort('created_at')}>
                        <div className="flex items-center gap-1.5">Date <SortIcon field="created_at" /></div>
                      </th>
                      <th className="px-6 py-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {isLoading ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-xs text-muted-foreground">Loading data...</td>
                      </tr>
                    ) : filteredData.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-xs text-muted-foreground">No data found.</td>
                      </tr>
                    ) : filteredData.map((item: any) => (
                      <tr key={item.id} className="group hover:bg-white/5 transition-colors cursor-pointer" onClick={() => setSelectedItem(item)}>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-primary font-bold text-xs">
                              {item.username?.[0]?.toUpperCase() || 'U'}
                            </div>
                            <p className="text-sm font-bold text-white group-hover:text-primary transition-colors">{item.username}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-white font-medium truncate max-w-[200px]">{item.subject}</p>
                          {item.category && <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-widest text-primary">{item.category}</span>}
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn("text-[10px] px-2 py-1 rounded-lg font-bold border", priorityColors[item.priority] || priorityColors.MEDIUM)}>
                            {item.priority || 'MEDIUM'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn("text-[10px] px-2 py-1 rounded-lg font-bold border", statusColors[item.status] || statusColors.OPEN)}>
                            {item.status || 'OPEN'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-muted-foreground">{new Date(item.created_at).toLocaleDateString()}</p>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedItem(item); }}
                            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/10 transition-all"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      {selectedItem && (activeTab === 'requests' || activeTab === 'complaints') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="glass-card w-full max-w-2xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {activeTab === 'requests' ? 'Request Details' : 'Complaint Details'}
              </h3>
              <button onClick={() => setSelectedItem(null)} className="p-2 rounded-lg hover:bg-white/5 transition-all">
                <XCircle className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <div className="p-8 space-y-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-purple-600/20 border border-white/10 flex items-center justify-center text-primary font-bold text-lg">
                    {selectedItem.username?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-white">{selectedItem.username}</h4>
                    <p className="text-xs text-muted-foreground">User ID: {selectedItem.user_id}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={cn("text-[10px] px-2 py-1 rounded-lg font-bold border", priorityColors[selectedItem.priority] || priorityColors.MEDIUM)}>
                    {selectedItem.priority || 'MEDIUM'} Priority
                  </span>
                  <span className={cn("text-[10px] px-2 py-1 rounded-lg font-bold border", statusColors[selectedItem.status] || statusColors.OPEN)}>
                    {selectedItem.status || 'OPEN'}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Subject</p>
                  <p className="text-sm text-white font-bold">{selectedItem.subject}</p>
                </div>
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Message</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{selectedItem.message}</p>
                </div>
              </div>

              <div className="space-y-4">
                <h5 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Internal Response</h5>
                <textarea
                  rows={4}
                  value={responseMessage}
                  onChange={(e) => setResponseMessage(e.target.value)}
                  placeholder="Type your response to the user..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
                ></textarea>
              </div>

              <div className="flex gap-3 pt-4">
                {(activeTab === 'requests' || activeTab === 'complaints') && (() => {
                  const isComplaint = activeTab === 'complaints';
                  const mutation = isComplaint ? deleteComplaintMutation : deleteRequestMutation;
                  const label = isComplaint ? 'complaint' : 'request';
                  return (
                    <button
                      onClick={() => { if (confirm(`Delete this ${label} permanently? This cannot be undone.`)) mutation.mutate(selectedItem.id); }}
                      disabled={mutation.isPending}
                      title={`Only available for resolved or ${isComplaint ? 'rejected' : 'closed'} ${label}s`}
                      className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-bold hover:bg-red-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {mutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  );
                })()}
                <button
                  onClick={() => updateStatusMutation.mutate({ id: selectedItem.id, type: activeTab as any, status: 'CLOSED' })}
                  disabled={updateStatusMutation.isPending}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 text-sm font-bold hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4 text-red-400" />
                  Close
                </button>
                <button
                  onClick={() => updateStatusMutation.mutate({ id: selectedItem.id, type: activeTab as any, status: 'RESOLVED' })}
                  disabled={updateStatusMutation.isPending || !responseMessage}
                  className="flex-[2] py-3 rounded-xl bg-gradient-to-br from-primary to-purple-600 text-sm font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {updateStatusMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Reply className="w-4 h-4" />}
                  {updateStatusMutation.isPending ? 'Processing...' : 'Send Response & Resolve'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}