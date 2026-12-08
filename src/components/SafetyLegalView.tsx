import { useState } from 'react';
import { LogOut, Mail, ShieldCheck, Trash2, UserX } from 'lucide-react';
import { SAFETY_CONTACT } from '../lib/constants';
import type { UserProfile } from '../types';

interface SafetyLegalViewProps {
  profile: UserProfile | null;
  blockedIds: string[];
  onUnblockPeer: (uid: string) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenOnboarding: () => void;
}

export function SafetyLegalView({
  profile,
  blockedIds,
  onUnblockPeer,
  onDeleteAccount,
  onLogout,
  onOpenOnboarding,
}: SafetyLegalViewProps) {
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

  const handleDelete = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      await onDeleteAccount();
      setDeleteConfirmText('');
      setDeleteFeedback('Your account, profile, and blocklist have been permanently deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-10 space-y-10">
      <div className="border-b border-neutral-200 pb-6">
        <p className="text-xs font-medium text-[#1D4ED8]">Compliance, Privacy & Account Controls</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111315]">
          Safety, Rules & Account Management
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Community Rules, Terms, Privacy & Published Contact */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#111315]">
              <ShieldCheck className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Community Rules (18+ Only)</h2>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm text-neutral-600 leading-relaxed">
              <li>
                All participants must be at least 18 years old with a verified account. Underage
                presence results in immediate termination and reporting.
              </li>
              <li>
                Zero tolerance for nudity, sexually explicit behavior, hate speech, harassment, or
                unsolicited recording of other participants.
              </li>
              <li>
                Automated frame checks and text moderation operate on live calls; flagged incidents
                are reviewed by Trust & Safety within 15 minutes.
              </li>
              <li>
                Use Gademeet strictly for language practice and shared-interest conversations—never
                for solicitation, spam, or external payment schemes.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#111315]">
              Terms & Privacy Summary
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600">
              Account PII (email address and birth-year verification) is stored in an isolated
              owner-only record separate from your matchmaking profile. Live peer video is routed
              peer-to-peer; only frames explicitly submitted for safety checks or incident reports
              are processed by our moderation endpoint.
            </p>
            <div className="border-t border-neutral-200 pt-4 flex flex-wrap items-center gap-3 text-sm">
              <Mail className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              <span className="font-medium text-[#111315]">
                Published Safety Contact: {SAFETY_CONTACT.email}
              </span>
              <span className="text-xs text-neutral-500">· {SAFETY_CONTACT.responseSla}</span>
            </div>
          </div>
        </section>

        {/* Right: Account Profile, Blocklist, and In-App Account Deletion */}
        <section className="lg:col-span-5 space-y-6">
          {deleteFeedback && (
            <div className="rounded-xl border border-[#15803D]/30 bg-emerald-50 p-4 text-sm text-[#15803D]">
              {deleteFeedback}
            </div>
          )}

          {profile ? (
            <>
              <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#111315]">
                        {profile.displayName}
                      </h2>
                      <p className="text-xs text-neutral-500">
                        {profile.language} · {profile.interests.join(' · ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-[#111315] hover:bg-neutral-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="border-t border-neutral-200 pt-4">
                  <h3 className="text-xs font-semibold text-[#111315] flex items-center gap-1.5">
                    <UserX className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                    <span>Blocked Members ({blockedIds.length})</span>
                  </h3>
                  {blockedIds.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-500">
                      You have not blocked any members.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-neutral-100">
                      {blockedIds.map((id) => (
                        <li key={id} className="flex items-center justify-between py-2 text-xs">
                          <span className="font-mono text-neutral-700">{id}</span>
                          <button
                            type="button"
                            onClick={() => onUnblockPeer(id)}
                            className="font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            Unblock
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#DC2626]/30 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#DC2626]">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold">Delete Account</h2>
                </div>
                <p className="text-xs leading-relaxed text-neutral-600">
                  Permanently removes your profile, age-verification record, and blocklist. Type{' '}
                  <span className="font-mono font-semibold text-[#111315]">DELETE</span> below to
                  confirm.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <label htmlFor="delete-confirm-input" className="sr-only">
                    Type DELETE to confirm account deletion
                  </label>
                  <input
                    id="delete-confirm-input"
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE"
                    className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-[#111315]"
                  />
                  <button
                    type="button"
                    disabled={
                      deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                    }
                    onClick={handleDelete}
                    className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {deleting ? 'Deleting...' : 'Delete Account'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#111315]">
                No active profile
              </h2>
              <p className="text-xs text-neutral-600">
                Complete 18+ verification to configure your language interests, manage your
                blocklist, or enter the video lounge.
              </p>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                Start 18+ Verification
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
