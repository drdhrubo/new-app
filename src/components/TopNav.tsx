import type { AppView, UserProfile } from '../types';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  profile: UserProfile | null;
  onOpenOnboarding: () => void;
}

export function TopNav({ activeView, onNavigate, profile, onOpenOnboarding }: TopNavProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'lounge', label: 'Video Lounge' },
    { id: 'hours', label: 'Chat Hours' },
    { id: 'moderation', label: 'Moderation' },
    { id: 'legal', label: 'Account' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-[#F6F6F4]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3 md:py-4">
        {/* Zone 1: Brand wordmark only (single line, no badges or subtitles) */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display text-xl font-bold tracking-tight text-[#111315] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          Gademeet
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] ${
                  isActive
                    ? 'text-[#111315] border-b-2 border-[#1D4ED8]'
                    : 'text-neutral-600 hover:text-[#111315]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="shrink-0">
          {profile ? (
            <button
              type="button"
              onClick={() => onNavigate(activeView === 'lounge' ? 'legal' : 'lounge')}
              className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              {activeView === 'lounge' ? profile.displayName : 'Open Lounge'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              Enter 18+ Lounge
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row within 15% sticky height budget */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-between gap-2 border-t border-neutral-200 px-4 py-2 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 rounded ${
                isActive ? 'bg-[#111315] text-white' : 'text-neutral-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
