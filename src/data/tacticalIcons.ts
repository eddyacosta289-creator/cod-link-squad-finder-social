export type TacticalIconCategoryId = 'combate' | 'gloria' | 'expresiones';

export interface TacticalIconCategory {
  id: TacticalIconCategoryId;
  label: string;
  shortLabel: string;
  badgeEmoji: string;
  icons: string[];
}

export interface QuickTacticalReaction {
  key: string;
  emoji: string;
  label: string;
}

export const TACTICAL_ICON_CATEGORIES: TacticalIconCategory[] = [
  {
    id: 'combate',
    label: 'Combate y Guerra',
    shortLabel: 'Combate',
    badgeEmoji: '🔫',
    icons: [
      '🔫',
      '💣',
      '🧨',
      '🔪',
      '⚔️',
      '🛡️',
      '🎯',
      '🏹',
      '🪖',
      '🚁',
      '✈️',
      '🚀',
      '🛰️',
      '💥',
      '🔥',
    ],
  },
  {
    id: 'gloria',
    label: 'Táctica y Gloria',
    shortLabel: 'Gloria',
    badgeEmoji: '👑',
    icons: [
      '👑',
      '🏆',
      '🎖️',
      '🥇',
      '⚡',
      '💀',
      '☠️',
      '🦅',
      '🐺',
      '🦁',
      '🫡',
      '💪',
      '🤝',
      '👀',
      '🚨',
    ],
  },
  {
    id: 'expresiones',
    label: 'Expresiones',
    shortLabel: 'Expresiones',
    badgeEmoji: '👍',
    icons: ['👍', '❤️', '😂', '😮', '😡', '💯', '✅', '❌', '💎', '🧊'],
  },
];

export const ALL_TACTICAL_ICONS: string[] = TACTICAL_ICON_CATEGORIES.flatMap(
  (category) => category.icons
);

const ALL_TACTICAL_ICONS_SET = new Set<string>(ALL_TACTICAL_ICONS);

/**
 * 5 reacciones rápidas visibles junto al botón "+"
 */
export const QUICK_TACTICAL_REACTIONS: QuickTacticalReaction[] = [
  { key: 'like', emoji: '👍', label: 'Me gusta' },
  { key: 'heart', emoji: '❤️', label: 'Me encanta' },
  { key: 'fire', emoji: '🔥', label: 'Fuego' },
  { key: '✈️', emoji: '✈️', label: 'Ataque aéreo' },
  { key: 'gun', emoji: '🔫', label: 'Fuego táctico' },
];

const QUICK_REACTION_KEYS_SET = new Set<string>(
  QUICK_TACTICAL_REACTIONS.map((item) => item.key)
);

const EMOJI_TO_CANONICAL_KEY: Record<string, string> = {
  '👍': 'like',
  '👎': 'dislike',
  '❤️': 'heart',
  '❤': 'heart',
  '🔥': 'fire',
  '🔫': 'gun',
};

const CANONICAL_KEY_TO_META: Record<string, { emoji: string; label: string }> = {
  like: { emoji: '👍', label: 'Me gusta' },
  dislike: { emoji: '👎', label: 'No me gusta' },
  heart: { emoji: '❤️', label: 'Me encanta' },
  fire: { emoji: '🔥', label: 'Fuego' },
  gun: { emoji: '🔫', label: 'Fuego táctico' },
  '✈️': { emoji: '✈️', label: 'Ataque aéreo' },
};

export function createEmptyPostReactions(): Record<string, number> {
  return {
    like: 0,
    dislike: 0,
    fire: 0,
    heart: 0,
  };
}

export function normalizeTacticalReactionKey(
  raw: string | null | undefined
): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed === 'respect') return 'heart';
  if (trimmed === 'plane') return '✈️';
  if (trimmed === 'like' || trimmed === 'dislike' || trimmed === 'fire' || trimmed === 'heart' || trimmed === 'gun') {
    return trimmed;
  }
  if (EMOJI_TO_CANONICAL_KEY[trimmed]) {
    return EMOJI_TO_CANONICAL_KEY[trimmed];
  }
  if (ALL_TACTICAL_ICONS_SET.has(trimmed)) {
    return trimmed;
  }
  return null;
}

export function isQuickTacticalReactionKey(key: string): boolean {
  return QUICK_REACTION_KEYS_SET.has(key);
}

export function getTacticalReactionMeta(key: string): {
  key: string;
  emoji: string;
  label: string;
} {
  const normalized = normalizeTacticalReactionKey(key) ?? key;
  const known = CANONICAL_KEY_TO_META[normalized];
  if (known) {
    return { key: normalized, ...known };
  }
  return {
    key: normalized,
    emoji: normalized,
    label: `Reacción ${normalized}`,
  };
}
