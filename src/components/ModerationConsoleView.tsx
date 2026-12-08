import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle2, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import type { BanRecord, LiveStats, SafetyReport } from '../types';

interface ModerationConsoleViewProps {
  stats: LiveStats;
  currentUid: string;
}

type StatusFilter = 'all' | 'pending' | 'actioned' | 'dismissed';

export function ModerationConsoleView({ stats, currentUid }: ModerationConsoleViewProps) {
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadModerationData = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, banRes] = await Promise.all([
        fetch('/api/moderation/reports'),
        fetch('/api/moderation/bans'),
      ]);
      const repData = await repRes.json();
      const banData = await banRes.json();
      setReports(Array.isArray(repData.reports) ? repData.reports : []);
      setBans(Array.isArray(banData.bans) ? banData.bans : []);
    } catch {
      setActionMessage('Unable to refresh moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModerationData();
  }, [loadModerationData]);

  const handleResolve = async (reportId: string, action: 'ban' | 'warn' | 'dismiss') => {
    setBusyId(reportId);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/moderation/reports/${encodeURIComponent(reportId)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          moderatorUid: currentUid || 'moderator_ops',
        }),
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setReports((prev) => prev.map((r) => (r.reportId === reportId ? data.report : r)));
        if (Array.isArray(data.bans)) {
          setBans(data.bans);
        }
        setActionMessage(
          action === 'ban'
            ? `Banned ${data.report.reportedName} and closed report.`
            : action === 'warn'
              ? `Issued formal warning for ${data.report.reportedName}.`
              : `Dismissed report ${reportId}.`,
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeBan = async (uid: string) => {
    setBusyId(uid);
    try {
      const res = await fetch('/api/moderation/bans/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.bans)) {
        setBans(data.bans);
        setActionMessage(`Ban revoked for ${uid}.`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.reportedName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.reportId.toLowerCase().includes(q)
      );
    });
  }, [reports, searchQuery, statusFilter]);

  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const actionedCount = reports.filter((r) => r.status === 'actioned').length;

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-10 space-y-8">
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">Trust & Safety Operations</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111315]">
            Moderation & Ban Console
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Review in-call user reports, automated frame/text triggers, and active account bans.
          </p>
        </div>

        <button
          type="button"
          onClick={loadModerationData}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 md:grid-cols-4">
        <div className="bg-white p-5">
          <p className="text-xs text-neutral-500">Pending Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111315] tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs text-neutral-500">Actioned Cases</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111315] tabular-nums">
            {actionedCount}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs text-neutral-500">Active Bans</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111315] tabular-nums">
            {bans.length}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs text-neutral-500">Waitlist Signups</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111315] tabular-nums">
            {stats.waitlistCount}
          </p>
        </div>
      </section>

      {actionMessage && (
        <div className="rounded-lg border border-[#15803D]/30 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-[#15803D]">
          {actionMessage}
        </div>
      )}

      {/* Report Queue */}
      <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1">
            {(['all', 'pending', 'actioned', 'dismissed'] as StatusFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white text-[#111315] shadow-sm'
                    : 'text-neutral-600 hover:text-[#111315]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <label htmlFor="mod-search" className="sr-only">
              Search reports
            </label>
            <input
              id="mod-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search member or reason..."
              className="w-full rounded-lg border border-neutral-300 bg-white pl-8 pr-3 py-1.5 text-xs text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
              <tr>
                <th className="px-4 py-3 font-medium">Reported Member</th>
                <th className="px-4 py-3 font-medium">Reason & Context</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Logged</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                    Loading incident reports...
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                    No reports match the current filter.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.reportId} className="hover:bg-neutral-50/75">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-[#111315]">{report.reportedName}</p>
                      <p className="font-mono text-[11px] text-neutral-500">{report.reportedUid}</p>
                    </td>
                    <td className="px-4 py-3 align-top max-w-sm">
                      <p className="font-medium text-[#111315]">{report.reason}</p>
                      {report.details && (
                        <p className="mt-0.5 text-neutral-600 leading-relaxed">{report.details}</p>
                      )}
                      {report.moderatorNote && (
                        <p className="mt-1 text-[11px] text-neutral-500">
                          Note: {report.moderatorNote}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          report.autoFlagSeverity === 'high'
                            ? 'text-[#DC2626]'
                            : report.autoFlagSeverity === 'low'
                              ? 'text-[#D97706]'
                              : 'text-neutral-600'
                        }`}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="capitalize">{report.autoFlagSeverity}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 font-medium capitalize ${
                          report.status === 'pending'
                            ? 'text-[#D97706]'
                            : report.status === 'actioned'
                              ? 'text-[#DC2626]'
                              : 'text-[#15803D]'
                        }`}
                      >
                        {report.status === 'dismissed' && (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{report.status}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-[11px] text-neutral-500 tabular-nums whitespace-nowrap">
                      {new Date(report.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      {report.status === 'pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === report.reportId}
                            onClick={() => handleResolve(report.reportId, 'ban')}
                            className="rounded-md bg-[#DC2626] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                          >
                            Ban User
                          </button>
                          <button
                            type="button"
                            disabled={busyId === report.reportId}
                            onClick={() => handleResolve(report.reportId, 'warn')}
                            className="rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#111315] hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                          >
                            Warn
                          </button>
                          <button
                            type="button"
                            disabled={busyId === report.reportId}
                            onClick={() => handleResolve(report.reportId, 'dismiss')}
                            className="rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] font-medium text-neutral-600 hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-neutral-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Bans Registry */}
      <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#111315]">
              Active Bans Registry
            </h2>
          </div>
          <span className="text-xs text-neutral-500 tabular-nums">{bans.length} active</span>
        </div>

        {bans.length === 0 ? (
          <p className="p-6 text-xs text-neutral-500">No active account bans.</p>
        ) : (
          <div className="divide-y divide-neutral-200">
            {bans.map((ban) => (
              <div
                key={ban.uid}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#111315]">
                    {ban.displayName || ban.uid}{' '}
                    <span className="font-mono font-normal text-neutral-500">({ban.uid})</span>
                  </p>
                  <p className="text-neutral-600 mt-0.5">
                    Reason: {ban.reason} · Report: {ban.reportId}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === ban.uid}
                  onClick={() => handleRevokeBan(ban.uid)}
                  className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-[#111315] hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                >
                  Revoke Ban
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
