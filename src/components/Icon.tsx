import type { CSSProperties } from 'react';

type IconName = 'search' | 'bookmark' | 'close' | 'filter' | 'chevron' | 'grid' | 'list' | 'check' | 'spark' | 'menu' | 'plus' | 'external';
export function Icon({ name, size = 22, filled = false, style }: { name: IconName; size?: number; filled?: boolean; style?: CSSProperties }) {
  const paths: Record<IconName, React.ReactNode> = {
    search: <><circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
    bookmark: <path d="M6 3.5h12v17l-6-4-6 4z"/>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    filter: <><path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>,
    grid: <><rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/></>,
    list: <><path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/></>,
    check: <path d="m5 12 4 4 10-10"/>,
    spark: <><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    external: <><path d="M14 3h7v7M10 14 21 3M10 3H3v18h18v-7"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name]}</svg>;
}
