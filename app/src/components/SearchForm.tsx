import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

export function SearchForm({ initial = '', onSearch, variant = 'default', autoFocus = false, label = 'Search products', submitLabel = 'Search' }: { initial?: string; onSearch: (query: string) => void; variant?: 'hero' | 'default' | 'compact'; autoFocus?: boolean; label?: string; submitLabel?: string }) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setValue(initial), [initial]);
  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);
  return <form className={`search-form search-form--${variant}`} role="search" onSubmit={event => { event.preventDefault(); onSearch(value.trim()); }}>
    <div className="search-input-wrap">
      <Icon name="search" size={22}/>
      <input ref={input} type="search" aria-label={label} placeholder="Try ‘minimal black watch’" value={value} onChange={event => setValue(event.target.value)} autoFocus={autoFocus} autoComplete="off" maxLength={240}/>
    </div>
    <button type="submit" className="button button--coral">{submitLabel}</button>
  </form>;
}
