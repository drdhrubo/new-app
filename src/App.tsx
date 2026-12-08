import { useEffect, useState } from 'react';
import { ChatHoursView } from './components/ChatHoursView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { LoungeCallView } from './components/LoungeCallView';
import { ModerationConsoleView } from './components/ModerationConsoleView';
import { OnboardingModal } from './components/OnboardingModal';
import { SafetyLegalView } from './components/SafetyLegalView';
import { TopNav } from './components/TopNav';
import { useGademeetSession } from './hooks/useGademeetSession';
import { SAFETY_CONTACT } from './lib/constants';
import type { AppView, LiveStats } from './types';

const INITIAL_STATS: LiveStats = {
  onlineUsers: 0,
  waitingInQueue: 0,
  activeCalls: 0,
  pendingReports: 1,
  totalBans: 1,
  waitlistCount: 1,
};

export default function App() {
  const {
    profile,
    blockedIds,
    loadingProfile,
    completeOnboarding,
    updatePreferences,
    blockPeer,
    unblockPeer,
    markBanned,
    deleteAccount,
    logout,
  } = useGademeetSession();

  const [activeView, setActiveView] = useState<AppView>(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1'
    ) {
      return 'lounge';
    }
    return 'landing';
  });
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [stats, setStats] = useState<LiveStats>(INITIAL_STATS);

  // Fetch initial server community stats
  useEffect(() => {
    let active = true;
    fetch('/api/community/stats')
      .then((res) => res.json())
      .then((data) => {
        if (active && data && typeof data.onlineUsers === 'number') {
          setStats(data);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [activeView]);

  const handleEnterLounge = () => {
    if (profile) {
      setActiveView('lounge');
    } else {
      setOnboardingOpen(true);
    }
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'lounge' && !profile && !loadingProfile) {
      setOnboardingOpen(true);
      return;
    }
    setActiveView(view);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F6F6F4] text-[#111315]">
        <TopNav
          activeView={activeView}
          onNavigate={handleNavigate}
          profile={profile}
          onOpenOnboarding={() => setOnboardingOpen(true)}
        />

        <div className="flex-1">
          {activeView === 'landing' && (
            <LandingView
              profile={profile}
              stats={stats}
              onEnterLounge={handleEnterLounge}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'lounge' && !profile && loadingProfile && (
            <main className="mx-auto max-w-[1280px] px-6 py-16">
              <div className="rounded-xl border border-neutral-200 bg-white p-8 text-sm text-neutral-600">
                Preparing verified video lounge...
              </div>
            </main>
          )}

          {activeView === 'lounge' && profile && (
            <LoungeCallView
              profile={profile}
              blockedIds={blockedIds}
              stats={stats}
              onUpdatePreferences={updatePreferences}
              onBlockPeer={blockPeer}
              onAccountBanned={markBanned}
              onStatsUpdate={setStats}
              onOpenModeration={() => setActiveView('moderation')}
            />
          )}

          {activeView === 'hours' && (
            <ChatHoursView stats={stats} onEnterLounge={handleEnterLounge} />
          )}

          {activeView === 'moderation' && (
            <ModerationConsoleView stats={stats} currentUid={profile?.uid || 'moderator_ops'} />
          )}

          {activeView === 'legal' && (
            <SafetyLegalView
              profile={profile}
              blockedIds={blockedIds}
              onUnblockPeer={unblockPeer}
              onDeleteAccount={async () => {
                await deleteAccount();
                setActiveView('landing');
              }}
              onLogout={async () => {
                await logout();
                setActiveView('landing');
              }}
              onOpenOnboarding={() => setOnboardingOpen(true)}
            />
          )}
        </div>

        <footer className="border-t border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-neutral-500">
            <p>
              Gademeet · 18+ Moderated Interest & Language Video Chat · {SAFETY_CONTACT.email}
            </p>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => handleNavigate('hours')}
                className="hover:text-[#111315] cursor-pointer"
              >
                Chat Hours
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('moderation')}
                className="hover:text-[#111315] cursor-pointer"
              >
                Moderation
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('legal')}
                className="hover:text-[#111315] cursor-pointer"
              >
                Rules, Terms & Account
              </button>
            </div>
          </div>
        </footer>

        <OnboardingModal
          isOpen={onboardingOpen}
          onClose={() => setOnboardingOpen(false)}
          onComplete={async (input) => {
            await completeOnboarding(input);
            setActiveView('lounge');
          }}
          onOpenLegal={() => setActiveView('legal')}
        />
      </div>
    </ErrorBoundary>
  );
}
