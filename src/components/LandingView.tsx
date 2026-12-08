import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, ShieldAlert, Video } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import {
  CHAT_HOURS_SCHEDULE,
  COMMUNITY_STARTER_PEERS,
  LANGUAGES,
  SAFETY_CONTACT,
} from '../lib/constants';
import { validateWaitlistInput } from '../lib/safety';
import type { AppView, LiveStats, UserProfile } from '../types';

interface LandingViewProps {
  profile: UserProfile | null;
  stats: LiveStats;
  onEnterLounge: () => void;
  onNavigate: (view: AppView) => void;
}

export function LandingView({
  profile,
  stats,
  onEnterLounge,
  onNavigate,
}: LandingViewProps) {
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistRegion, setWaitlistRegion] = useState('Dhaka, Bangladesh');
  const [waitlistLanguage, setWaitlistLanguage] = useState<string>('Bengali');
  const [waitlistErrors, setWaitlistErrors] = useState<Record<string, string>>({});
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistSuccess, setWaitlistSuccess] = useState<string | null>(null);

  const handleWaitlistSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setWaitlistSuccess(null);

    const validation = validateWaitlistInput({
      email: waitlistEmail,
      region: waitlistRegion,
      language: waitlistLanguage,
    });
    if (!validation.valid) {
      setWaitlistErrors(validation.errors);
      return;
    }

    setWaitlistErrors({});
    setWaitlistSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: waitlistEmail,
          region: waitlistRegion,
          language: waitlistLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaitlistErrors({ email: data.error || 'Unable to register.' });
        return;
      }

      // Mirror into Firestore waitlist when online
      addDoc(collection(db, 'waitlist'), {
        email: waitlistEmail.trim().toLowerCase(),
        region: waitlistRegion.trim(),
        language: waitlistLanguage.trim(),
        createdAt: serverTimestamp(),
      }).catch(() => undefined);

      setWaitlistSuccess(
        data.alreadyRegistered
          ? `${waitlistEmail.trim()} is already on the ${waitlistRegion} launch list.`
          : `Confirmed for ${waitlistRegion} chat hours (${waitlistLanguage}).`,
      );
      setWaitlistEmail('');
    } catch {
      setWaitlistErrors({ email: 'Network error while saving waitlist request.' });
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-12 md:py-16 space-y-20">
      {/* Hero Split */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-sm font-medium text-[#1D4ED8]">
            18+ Verified · Interest & Language Exchange · Dhaka & Global
          </p>
          <h1
            className="font-display font-bold tracking-tight text-[#111315] leading-[1.08]"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
          >
            Face-to-face language practice, moderated from frame one.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-neutral-600">
            Gademeet replaces anonymous random chat with verified 18+ accounts, shared-interest
            pairing, automated frame and text screening, and scheduled regional chat hours so every
            room is active and safe.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onEnterLounge}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{profile ? 'Open Video Lounge' : 'Start 18+ Verification'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('moderation')}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-medium text-[#111315] transition-colors hover:bg-neutral-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Inspect Moderation Console</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] lg:min-h-[420px] overflow-hidden rounded-xl border border-neutral-200 bg-[#111315]">
            <img
              src="/src/assets/images/hero_gademeet_call_1796750515052.jpg"
              alt="Member smiling during a language practice video call at a sunlit desk"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
              <p className="text-xs font-medium text-neutral-200">
                1-to-1 Video Lounge · Live Text & Frame Guard · Instant Block
              </p>
              <p className="mt-1 font-display text-lg font-semibold">
                Paired by language & 1–3 curated interests — never anonymous strangers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-Column Safety & Launch Metrics Strip */}
      <section
        aria-label="Platform safety commitments"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 md:grid-cols-4"
      >
        <div className="bg-white p-6">
          <p className="font-display text-3xl font-bold text-[#111315] tabular-nums">15 min</p>
          <p className="mt-1 text-sm text-neutral-600">Incident report review SLA</p>
        </div>
        <div className="bg-white p-6">
          <p className="font-display text-3xl font-bold text-[#111315] tabular-nums">1 hr</p>
          <p className="mt-1 text-sm text-neutral-600">Confirmed bad-actor ban window</p>
        </div>
        <div className="bg-white p-6">
          <p className="font-display text-3xl font-bold text-[#111315] tabular-nums">18+</p>
          <p className="mt-1 text-sm text-neutral-600">Verified accounts & birth-year gate</p>
        </div>
        <div className="bg-white p-6">
          <p className="font-display text-3xl font-bold text-[#111315] tabular-nums">
            {stats.waitlistCount + stats.onlineUsers}
          </p>
          <p className="mt-1 text-sm text-neutral-600">Early members & live queue sessions</p>
        </div>
      </section>

      {/* Core Capabilities & Starter Community */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#111315]">
            Built around safety rules from day one
          </h2>
          <ol className="space-y-6 border-t border-neutral-200 pt-6">
            <li className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-[#111315]">
                01. Interest & language pairing
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Members pick 1 to 3 topics and a spoken language before entering the queue, turning
                random matches into focused conversations.
              </p>
            </li>
            <li className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-[#111315]">
                02. One-tap report, block & live moderation
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Every call features instant termination, permanent mutual blocklists, automated
                chat/frame screening, and a human moderator queue.
              </p>
            </li>
            <li className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-[#111315]">
                03. Daily minute caps & scheduled chat hours
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Free accounts include a 30-minute daily allowance and regional launch windows to
                eliminate empty rooms and keep video costs sustainable.
              </p>
            </li>
          </ol>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-neutral-200 bg-white p-6 md:p-8">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#111315]">
                Starter language partners
              </h3>
              <p className="text-xs text-neutral-500">
                Active during Dhaka & Global conversational chat hours
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hours')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View chat hours
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {COMMUNITY_STARTER_PEERS.map((peer) => (
              <div
                key={peer.uid}
                className="flex items-start gap-3.5 rounded-lg border border-neutral-200 p-4"
              >
                <img
                  src={peer.avatarUrl}
                  alt={peer.displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover shrink-0 bg-neutral-100"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#111315] truncate">
                    {peer.displayName}
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {peer.language} · {peer.region}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">{peer.bio}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-4 text-xs text-neutral-600">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Next window: {CHAT_HOURS_SCHEDULE[0].window}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-neutral-700" aria-hidden="true" />
              <span>Trust desk: {SAFETY_CONTACT.email}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Regional Waitlist Capture */}
      <section className="rounded-xl border border-neutral-200 bg-white p-8 md:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#111315]">
              Join the regional launch waitlist
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600">
              Launching first in Bangladesh and South Asia evening hours so matching stays under 20
              seconds. Reserve your spot for weekly chat-hour invites.
            </p>
          </div>

          <form onSubmit={handleWaitlistSubmit} className="lg:col-span-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="waitlist-email" className="block text-xs font-medium text-neutral-700">
                Email address
              </label>
              <input
                id="waitlist-email"
                type="email"
                value={waitlistEmail}
                onChange={(e) => setWaitlistEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
              />
              {waitlistErrors.email && (
                <p className="mt-1 text-xs text-[#DC2626]">{waitlistErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="waitlist-region" className="block text-xs font-medium text-neutral-700">
                Region / City
              </label>
              <input
                id="waitlist-region"
                type="text"
                value={waitlistRegion}
                onChange={(e) => setWaitlistRegion(e.target.value)}
                placeholder="Dhaka, Bangladesh"
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
              />
              {waitlistErrors.region && (
                <p className="mt-1 text-xs text-[#DC2626]">{waitlistErrors.region}</p>
              )}
            </div>

            <div className="flex flex-col justify-between">
              <div>
                <label htmlFor="waitlist-language" className="block text-xs font-medium text-neutral-700">
                  Practice language
                </label>
                <select
                  id="waitlist-language"
                  value={waitlistLanguage}
                  onChange={(e) => setWaitlistLanguage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-4 pt-2">
              {waitlistSuccess ? (
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{waitlistSuccess}</span>
                </p>
              ) : (
                <p className="text-xs text-neutral-500">
                  No spam. Used only for regional launch windows.
                </p>
              )}
              <button
                type="submit"
                disabled={waitlistSubmitting}
                className="rounded-lg bg-[#111315] px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {waitlistSubmitting ? 'Saving...' : 'Reserve Launch Spot'}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
