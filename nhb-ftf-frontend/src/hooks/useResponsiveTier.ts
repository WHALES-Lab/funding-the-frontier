import { useEffect, useState } from 'react';

// Layout tiers — keep in sync with the breakpoints in ui/common/_variables.scss
export type ResponsiveTier = 'mobile' | 'tablet' | 'laptop' | 'desktop' | 'wide';

const QUERIES: [ResponsiveTier, string][] = [
  ['wide', '(min-width: 1920px)'],
  ['desktop', '(min-width: 1440px)'],
  ['laptop', '(min-width: 1024px)'],
  ['tablet', '(min-width: 768px)'],
];

const currentTier = (): ResponsiveTier => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'desktop';
  for (const [tier, query] of QUERIES) {
    if (window.matchMedia(query).matches) return tier;
  }
  return 'mobile';
};

/** Current layout tier, updated live when the viewport crosses a breakpoint. */
export const useResponsiveTier = (): ResponsiveTier => {
  const [tier, setTier] = useState<ResponsiveTier>(currentTier);
  useEffect(() => {
    const lists = QUERIES.map(([, q]) => window.matchMedia(q));
    const onChange = () => setTier(currentTier());
    lists.forEach(l => l.addEventListener ? l.addEventListener('change', onChange) : l.addListener(onChange));
    return () => lists.forEach(l => l.removeEventListener ? l.removeEventListener('change', onChange) : l.removeListener(onChange));
  }, []);
  return tier;
};

/**
 * Ant Design base tokens per tier, so antd controls match the fluid CSS type
 * scale. Touch tiers get taller controls (>= 32px targets).
 */
export const antdTokensForTier = (tier: ResponsiveTier) => {
  switch (tier) {
    case 'wide':    return { fontSize: 15, controlHeight: 32, controlHeightSM: 26 };
    case 'desktop': return { fontSize: 14, controlHeight: 30, controlHeightSM: 24 };
    case 'laptop':  return { fontSize: 13, controlHeight: 28, controlHeightSM: 24 };
    case 'tablet':  return { fontSize: 14, controlHeight: 36, controlHeightSM: 32 };
    default:        return { fontSize: 14, controlHeight: 40, controlHeightSM: 32 };
  }
};
