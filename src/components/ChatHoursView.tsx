import { CalendarClock, Globe2, ArrowRight } from 'lucide-react';
import { CHAT_HOURS_SCHEDULE, COMMUNITY_STARTER_PEERS } from '../lib/constants';
import type { LiveStats } from '../types';

interface ChatHoursViewProps {
  stats: LiveStats;
  onEnterLounge: () => void;
}

export function ChatHoursView({ stats, onEnterLounge }: ChatHoursViewProps) {
  return (
    <main className="mx-auto max-w-[1280px] px-6 py-10 space-y-10">
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">Regional Launch Windows</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111315]">
            Scheduled Chat Hours
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Coordinated language-exchange hours concentrate active members in the same time window so
            wait times stay under 20 seconds.
          </p>
        </div>
        <button
          type="button"
          onClick={onEnterLounge}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Join Active Lounge</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {CHAT_HOURS_SCHEDULE.map((slot, index) => (
          <div key={slot.id} className="rounded-xl border border-neutral-200 bg-white p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>Window 0{index + 1}</span>
              <CalendarClock className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#111315]">{slot.title}</h2>
            <p className="font-mono text-xs text-[#111315] tabular-nums">{slot.window}</p>
            <p className="text-xs text-neutral-600">
              {slot.region} · {slot.focus}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#111315]">
              Community Language Hosts
            </h2>
          </div>
          <p className="text-xs text-neutral-600 tabular-nums">
            {stats.onlineUsers} connected · {stats.waitingInQueue} waiting in queue ·{' '}
            {stats.activeCalls} active calls
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {COMMUNITY_STARTER_PEERS.map((peer) => (
            <div
              key={peer.uid}
              className="flex items-center gap-4 rounded-lg border border-neutral-200 p-4"
            >
              <img
                src={peer.avatarUrl}
                alt={peer.displayName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-semibold text-[#111315]">
                  {peer.displayName}
                </p>
                <p className="text-xs text-neutral-500">
                  {peer.language} · {peer.interests.join(' / ')}
                </p>
                <p className="mt-1 text-xs text-neutral-600">{peer.bio}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
