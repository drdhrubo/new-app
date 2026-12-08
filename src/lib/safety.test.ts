import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateOnboardingInput,
  validateWaitlistInput,
  classifyTextSafety,
  formatCallDuration,
  calculateRemainingMinutes,
} from './safety';

test('validateOnboardingInput enforces 18+ age gate and 1-3 interests', () => {
  const valid = validateOnboardingInput(
    {
      displayName: 'Nadia R',
      birthYear: 2001,
      ageConfirmed: true,
      acceptedRules: true,
      interests: ['Language Practice'],
      language: 'Bengali',
    },
    2026,
  );
  assert.equal(valid.valid, true);

  const underage = validateOnboardingInput(
    {
      displayName: 'Young User',
      birthYear: 2010,
      ageConfirmed: true,
      acceptedRules: true,
      interests: ['Language Practice'],
      language: 'English',
    },
    2026,
  );
  assert.equal(underage.valid, false);
  assert.ok(underage.errors.birthYear);

  const tooManyTags = validateOnboardingInput(
    {
      displayName: 'Nadia',
      birthYear: 1998,
      ageConfirmed: true,
      acceptedRules: true,
      interests: ['A', 'B', 'C', 'D'],
      language: 'English',
    },
    2026,
  );
  assert.equal(tooManyTags.valid, false);
  assert.ok(tooManyTags.errors.interests);
});

test('validateWaitlistInput validates email and region', () => {
  assert.equal(
    validateWaitlistInput({ email: 'hello@example.com', region: 'Dhaka', language: 'Bengali' }).valid,
    true,
  );
  assert.equal(
    validateWaitlistInput({ email: 'not-an-email', region: '', language: 'English' }).valid,
    false,
  );
});

test('classifyTextSafety allows safe chat and blocks high/low risk messages', () => {
  assert.equal(classifyTextSafety('Hi! Excited to practice Japanese today.').allowed, true);

  const highRisk = classifyTextSafety('send nudes right now');
  assert.equal(highRisk.allowed, false);
  assert.equal(highRisk.severity, 'high');

  const solicitation = classifyTextSafety('add my telegram +8801712345678');
  assert.equal(solicitation.allowed, false);
  assert.equal(solicitation.severity, 'low');
});

test('formatCallDuration and calculateRemainingMinutes format cleanly', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(125), '02:05');
  assert.equal(calculateRemainingMinutes(12, 30), 18);
  assert.equal(calculateRemainingMinutes(35, 30), 0);
});
