export interface OnboardingInput {
  displayName: string;
  birthYear: number;
  ageConfirmed: boolean;
  acceptedRules: boolean;
  interests: string[];
  language: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateOnboardingInput(
  input: OnboardingInput,
  currentYear = new Date().getFullYear(),
): ValidationResult {
  const errors: Record<string, string> = {};
  const trimmedName = input.displayName.trim();

  if (trimmedName.length < 2 || trimmedName.length > 40) {
    errors.displayName = 'Display name must be between 2 and 40 characters.';
  }

  if (!Number.isInteger(input.birthYear) || input.birthYear < 1900 || input.birthYear > currentYear) {
    errors.birthYear = 'Enter a valid 4-digit birth year.';
  } else if (currentYear - input.birthYear < 18) {
    errors.birthYear = 'Gademeet is strictly 18+ only.';
  }

  if (!input.ageConfirmed) {
    errors.ageConfirmed = 'Confirm that you are at least 18 years old.';
  }

  if (!input.acceptedRules) {
    errors.acceptedRules = 'You must accept the Community Rules, Terms, and Privacy Policy.';
  }

  if (!Array.isArray(input.interests) || input.interests.length < 1 || input.interests.length > 3) {
    errors.interests = 'Pick 1 to 3 interest tags for matchmaking.';
  }

  if (!input.language || input.language.trim().length < 2) {
    errors.language = 'Select your primary conversation language.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface WaitlistInput {
  email: string;
  region: string;
  language: string;
}

export function validateWaitlistInput(input: WaitlistInput): ValidationResult {
  const errors: Record<string, string> = {};
  const email = input.email.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email) || email.length > 120) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.region || input.region.trim().length < 2 || input.region.trim().length > 60) {
    errors.region = 'Enter your launch region or city.';
  }
  if (!input.language || input.language.trim().length < 2 || input.language.trim().length > 40) {
    errors.language = 'Select your preferred language.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface TextSafetyResult {
  allowed: boolean;
  flagged: boolean;
  severity: 'none' | 'low' | 'high';
  reason?: string;
}

const HIGH_RISK_PATTERNS = [
  /\b(underage|minor|child\s*porn|csam|loli)\b/i,
  /\b(nude\s*pics|send\s*nudes|strip\s*for|cam\s*sex|onlyfans\.com)\b/i,
  /\b(kill\s*yourself|kys|doxx|swat)\b/i,
];

const LOW_RISK_PATTERNS = [
  /\b(whatsapp|telegram|snapchat)\s*[:@]?\s*\+?\d{6,}/i,
  /\b(crypto\s*giveaway|wire\s*money|cashapp\s*me)\b/i,
];

export function classifyTextSafety(rawText: string): TextSafetyResult {
  const text = rawText.trim();
  if (!text) {
    return { allowed: false, flagged: false, severity: 'none', reason: 'Message cannot be empty.' };
  }
  if (text.length > 500) {
    return { allowed: false, flagged: false, severity: 'none', reason: 'Message exceeds 500 character limit.' };
  }

  for (const pattern of HIGH_RISK_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        flagged: true,
        severity: 'high',
        reason: 'Message blocked by automated safety filter for prohibited or abusive content.',
      };
    }
  }

  for (const pattern of LOW_RISK_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        flagged: true,
        severity: 'low',
        reason: 'Sharing external solicitation or payment links is blocked in calls.',
      };
    }
  }

  return { allowed: true, flagged: false, severity: 'none' };
}

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculateRemainingMinutes(used: number, limit: number): number {
  return Math.max(0, Math.round((limit - used) * 10) / 10);
}
