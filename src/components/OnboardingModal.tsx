import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { COMMUNITY_STARTER_PEERS, INTEREST_TAGS, LANGUAGES } from '../lib/constants';
import { validateOnboardingInput } from '../lib/safety';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (input: {
    displayName: string;
    birthYear: number;
    language: string;
    interests: string[];
    avatarUrl: string;
    mode: 'firebase' | 'preview';
  }) => Promise<unknown>;
  onOpenLegal: () => void;
}

const AVATAR_CHOICES = COMMUNITY_STARTER_PEERS.map((p) => ({
  label: p.displayName.split(' ')[0],
  url: p.avatarUrl,
}));

export function OnboardingModal({
  isOpen,
  onClose,
  onComplete,
  onOpenLegal,
}: OnboardingModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [language, setLanguage] = useState<string>('English');
  const [interests, setInterests] = useState<string[]>(['Language Practice']);
  const [avatarUrl, setAvatarUrl] = useState<string>(AVATAR_CHOICES[2].url);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittingMode, setSubmittingMode] = useState<'firebase' | 'preview' | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleInterest = (tag: string) => {
    setInterests((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), tag];
      }
      return [...prev, tag];
    });
  };

  const handleSubmit = async (mode: 'firebase' | 'preview') => {
    setSubmitError(null);
    const parsedYear = Number(birthYear);
    const validation = validateOnboardingInput({
      displayName,
      birthYear: parsedYear,
      ageConfirmed,
      acceptedRules,
      interests,
      language,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmittingMode(mode);
    try {
      await onComplete({
        displayName,
        birthYear: parsedYear,
        language,
        interests,
        avatarUrl,
        mode,
      });
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to complete verification. Please try again.',
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl rounded-xl border border-neutral-200 bg-white p-6 md:p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <p className="text-xs font-medium text-[#1D4ED8] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>18+ Account Verification Required</span>
            </p>
            <h2 id="onboarding-title" className="mt-1 font-display text-2xl font-bold text-[#111315]">
              Create your Gademeet profile
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification dialog"
            className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit('preview');
          }}
          className="mt-5 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-name" className="block text-sm font-medium text-[#111315]">
                Display name
              </label>
              <input
                id="onboard-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Nadia Rahman"
                maxLength={40}
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
              />
              {errors.displayName && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.displayName}</p>
              )}
            </div>

            <div>
              <label htmlFor="onboard-birth-year" className="block text-sm font-medium text-[#111315]">
                Birth year (18+ only)
              </label>
              <input
                id="onboard-birth-year"
                type="number"
                inputMode="numeric"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="e.g. 1998"
                min={1900}
                max={new Date().getFullYear()}
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm tabular-nums text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
              />
              {errors.birthYear && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.birthYear}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="onboard-language" className="block text-sm font-medium text-[#111315]">
                Primary conversation language
              </label>
              <select
                id="onboard-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#1D4ED8] focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#111315]">Studio portrait</span>
              <div className="mt-1.5 flex items-center gap-2">
                {AVATAR_CHOICES.map((choice) => (
                  <button
                    key={choice.url}
                    type="button"
                    onClick={() => setAvatarUrl(choice.url)}
                    aria-label={`Select portrait ${choice.label}`}
                    aria-pressed={avatarUrl === choice.url}
                    className={`h-10 w-10 overflow-hidden rounded-full border-2 transition-transform cursor-pointer ${
                      avatarUrl === choice.url
                        ? 'border-[#1D4ED8] scale-105'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={choice.url}
                      alt={choice.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#111315]">
                Select 1 to 3 matching interests
              </span>
              <span className="text-xs text-neutral-500 tabular-nums">
                {interests.length} / 3 selected
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {INTEREST_TAGS.map((tag) => {
                const selected = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    aria-pressed={selected}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            {errors.interests && (
              <p className="mt-1 text-xs text-[#DC2626]">{errors.interests}</p>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <label className="flex items-start gap-2.5 text-sm text-[#111315] cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-[#1D4ED8]"
              />
              <span>I confirm I am 18 years or older. Minors are strictly prohibited.</span>
            </label>
            {errors.ageConfirmed && (
              <p className="text-xs text-[#DC2626]">{errors.ageConfirmed}</p>
            )}

            <label className="flex items-start gap-2.5 text-sm text-[#111315] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedRules}
                onChange={(e) => setAcceptedRules(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-[#1D4ED8]"
              />
              <span>
                I agree to live automated moderation,{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal();
                  }}
                  className="underline text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                >
                  Community Rules, Terms & Privacy Policy
                </button>
                .
              </span>
            </label>
            {errors.acceptedRules && (
              <p className="text-xs text-[#DC2626]">{errors.acceptedRules}</p>
            )}
          </div>

          {submitError && (
            <div className="rounded-lg border border-[#DC2626]/30 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
              {submitError}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end pt-2 border-t border-neutral-200">
            <button
              type="button"
              disabled={submittingMode !== null}
              onClick={() => handleSubmit('firebase')}
              className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#111315] hover:bg-neutral-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submittingMode === 'firebase' ? 'Connecting Google...' : 'Continue with Google'}
            </button>
            <button
              type="submit"
              disabled={submittingMode !== null}
              className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submittingMode === 'preview' ? 'Entering Lounge...' : 'Verify & Enter Lounge'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
