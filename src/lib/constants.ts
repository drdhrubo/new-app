export const LANGUAGES = [
  'English',
  'Bengali',
  'Spanish',
  'Japanese',
  'French',
  'German',
  'Korean',
  'Arabic',
  'Portuguese',
  'Mandarin',
] as const;

export const INTEREST_TAGS = [
  'Language Practice',
  'Software & Design',
  'Film & Photography',
  'Books & Writing',
  'Travel & Culture',
  'Music & Acoustic',
  'Startups & Indie',
  'Academic Study',
  'Culinary & Coffee',
  'Chess & Strategy',
] as const;

export const REPORT_REASONS = [
  'Inappropriate or explicit conduct',
  'Harassment or hate speech',
  'Underage user concern',
  'Spam or solicitation',
  'Non-consensual recording',
] as const;

export const CHAT_HOURS_SCHEDULE = [
  {
    id: 'dhaka-evening',
    title: 'South Asia & English Practice',
    window: '20:00 – 22:00 BST (UTC+6)',
    region: 'Dhaka & South Asia',
    focus: 'English / Bengali',
  },
  {
    id: 'global-tech',
    title: 'Global Makers & Language Exchange',
    window: '14:00 – 16:00 UTC',
    region: 'Global',
    focus: 'English / Japanese / German',
  },
  {
    id: 'americas-spanish',
    title: 'Americas Conversational Hour',
    window: '19:00 – 21:00 EST',
    region: 'North & South America',
    focus: 'Spanish / Portuguese / English',
  },
] as const;

export const COMMUNITY_STARTER_PEERS = [
  {
    uid: 'peer_aria_chen',
    displayName: 'Aria Chen',
    avatarUrl: '/src/assets/images/avatar_aria_chen_1796750516581.jpg',
    language: 'Japanese',
    interests: ['Language Practice', 'Film & Photography'],
    region: 'Tokyo / UTC+9',
    bio: 'Practicing conversational English and discussing independent cinema.',
  },
  {
    uid: 'peer_mateo_silva',
    displayName: 'Mateo Silva',
    avatarUrl: '/src/assets/images/avatar_mateo_silva_1796750517073.jpg',
    language: 'Spanish',
    interests: ['Language Practice', 'Culinary & Coffee'],
    region: 'Bogotá / UTC-5',
    bio: 'Native Spanish speaker trading coffee recipes and intermediate French.',
  },
  {
    uid: 'peer_nadia_rahman',
    displayName: 'Nadia Rahman',
    avatarUrl: '/src/assets/images/avatar_nadia_rahman_1796750518134.jpg',
    language: 'Bengali',
    interests: ['Software & Design', 'Books & Writing'],
    region: 'Dhaka / UTC+6',
    bio: 'Product designer hosting evening Bengali-English practice sessions.',
  },
  {
    uid: 'peer_lukas_weber',
    displayName: 'Lukas Weber',
    avatarUrl: '/src/assets/images/avatar_lukas_weber_1796750518417.jpg',
    language: 'German',
    interests: ['Chess & Strategy', 'Startups & Indie'],
    region: 'Berlin / UTC+1',
    bio: 'Indie developer up for rapid chess talk and German conversation.',
  },
] as const;

export const SAFETY_CONTACT = {
  email: 'safety@gademeet.com',
  responseSla: 'Reports reviewed within 15 minutes · Critical bans within 1 hour',
  entityName: 'Gademeet Safety & Trust Operations',
  jurisdiction: 'Dhaka, Bangladesh & Global Trust Desk',
};
