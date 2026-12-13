import { useEffect, useMemo, useRef, useState } from 'react';
import { categories } from './types';
import type { Category, Product, RankedProduct, SearchMode } from './types';
import { exampleQueries, products } from './data/catalogue';
import { Icon } from './components/Icon';
import { SearchForm } from './components/SearchForm';
import { ProductCard } from './components/ProductCard';
import { keywordSearch, neuralSearch, validateEndpoint } from './lib/search';
import { readStored, writeStored } from './lib/storage';

type Page = 'home' | 'search' | 'saved' | 'compare' | 'about';
type Route = { page: Page; query: string; category: Category };
function initialModelEndpoint(): string {
  const stored = readStored<unknown>('product-search:endpoint:v2', null);
  if (typeof stored === 'string') return stored;
  const previous = readStored<unknown>('product-search:endpoint', null);
  if (typeof previous === 'string' && previous.trim()) return previous;
  return import.meta.env.VITE_MODEL_ENDPOINT?.trim()
    || (import.meta.env.DEV ? 'http://127.0.0.1:8000/rank' : new URL('/rank', window.location.origin).toString());
}
function getRoute(): Route {
  const [path, search = ''] = window.location.hash.slice(1).split('?');
  const params = new URLSearchParams(search);
  const page = path?.replace('/', '') || 'home';
  const category = params.get('category');
  return { page: ['search', 'saved', 'compare', 'about'].includes(page) ? page as Page : 'home', query: params.get('q')?.slice(0, 240) ?? '', category: categories.includes(category as Category) ? category as Category : 'All products' };
}
function go(page: Page, query = '', category: Category = 'All products') {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (category !== 'All products') params.set('category', category);
  const target = page === 'home' ? '/' : `/${page}${params.size ? `?${params}` : ''}`;
  if (window.location.hash === `#${target}`) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else window.location.hash = target;
}

function ProductDialog({ product, saved, onSave, onClose }: { product: Product | null; saved: boolean; onSave: (id: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (product) dialog.current?.showModal(); else dialog.current?.close(); }, [product]);
  return <dialog ref={dialog} className="product-dialog" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="product-dialog-title">
    {product && <>
      <button className="icon-button dialog-close" aria-label="Close product details" onClick={onClose}><Icon name="close"/></button>
      <div className="product-dialog-photo"><img src={product.image} alt={product.name}/></div>
      <div className="product-dialog-copy">
        <span className="eyebrow">{product.category}</span><h2 id="product-dialog-title">{product.name}</h2><p className="product-dialog-subtitle">{product.subtitle}</p>
        <p>{product.description}</p>
        <div className="detail-pairs"><div><span>Colour</span><strong>{product.color}</strong></div><div><span>Material</span><strong>{product.material}</strong></div></div>
        <ul className="product-details">{product.details.map(detail => <li key={detail}><Icon name="check" size={16}/>{detail}</li>)}</ul>
        <button className={`button ${saved ? 'button--outline' : 'button--navy'}`} onClick={() => onSave(product.id)} aria-pressed={saved}><Icon name="bookmark" size={18} filled={saved}/>{saved ? 'Saved to your collection' : 'Save to your collection'}</button>
        <p className="fine-print">Illustrative product from our demo catalogue.</p>
      </div>
    </>}
  </dialog>;
}

function ConnectionPanel({ endpoint, onConnect, onDisconnect, busy }: { endpoint: string; onConnect: (endpoint: string) => void; onDisconnect: () => void; busy: boolean }) {
  const [draft, setDraft] = useState(endpoint);
  const [error, setError] = useState('');
  useEffect(() => setDraft(endpoint), [endpoint]);
  return <details className="connection-panel" open={!endpoint}>
    <summary><span><Icon name="spark" size={18}/>Your model connection</span><Icon name="chevron" size={17}/></summary>
    <div className="connection-body">
      <div><h3>Bring your own ranking model.</h3><p>Connect a Python service when it is ready. Queries and demo product descriptions are sent to the endpoint you enter.</p></div>
      <form onSubmit={event => { event.preventDefault(); try { const value = validateEndpoint(draft); setError(''); onConnect(value); } catch (issue) { setError((issue as Error).message); } }}>
        <label htmlFor="model-endpoint">Ranking endpoint</label>
        <div className="connection-field"><input id="model-endpoint" type="url" placeholder="http://localhost:8000/rank" value={draft} onChange={event => setDraft(event.target.value)} required/><button type="submit" className="button button--navy" disabled={busy}>Connect & run</button></div>
        {error && <p className="field-error" role="alert">{error}</p>}
        {endpoint && <button className="text-button disconnect-button" type="button" onClick={() => { onDisconnect(); setDraft(''); }}>Disconnect endpoint</button>}
        <p className="fine-print">Endpoint preference is saved in this browser. No API keys are required by this interface.</p>
      </form>
      <details className="api-details"><summary>View the API contract</summary><p>POST JSON with a query, top_k and candidates. Return results in ranked order, using the supplied product IDs.</p><pre>{`{\n  "results": [\n    { "id": "watch-noir", "score": 0.92 },\n    { "id": "watch-silver", "score": 0.64 }\n  ]\n}`}</pre><p className="fine-print">Example response only. Scores are model-defined, not assumed to be probabilities. The service must allow CORS from this website.</p><a className="text-link" href="/model-api.json" download>Download the integration contract</a></details>
    </div>
  </details>;
}

export default function App() {
  const [route, setRoute] = useState<Route>(getRoute);
  const [savedIds, setSavedIds] = useState<string[]>(() => { const stored = readStored<unknown>('product-search:saved', []); return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string' && products.some(product => product.id === id)) : []; });
  const [endpoint, setEndpoint] = useState<string>(initialModelEndpoint);
  const [mode, setMode] = useState<SearchMode>('keyword');
  const [sort, setSort] = useState('relevance');
  const [color, setColor] = useState('All colours');
  const [material, setMaterial] = useState('All materials');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [listView, setListView] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [selected, setSelected] = useState<Product | null>(null);
  const [neural, setNeural] = useState<RankedProduct[]>([]);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState('');
  const [toast, setToast] = useState('');
  const [retry, setRetry] = useState(0);
  const headerSearch = useRef<HTMLDialogElement>(null);
  const openQuickSearch = () => {
    headerSearch.current?.showModal();
    headerSearch.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };
  const saved = useMemo(() => new Set(savedIds), [savedIds]);

  useEffect(() => {
    const update = () => { setRoute(getRoute()); setMenuOpen(false); setSelected(null); setColor('All colours'); setMaterial('All materials'); window.scrollTo({ top: 0, behavior: 'instant' }); };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(() => { document.title = `${route.page === 'home' ? 'Find what fits' : route.page === 'search' ? route.query || route.category : route.page.charAt(0).toUpperCase() + route.page.slice(1)} — Product Search`; }, [route]);
  useEffect(() => { writeStored('product-search:saved', savedIds); }, [savedIds]);
  useEffect(() => { writeStored('product-search:endpoint:v2', endpoint); }, [endpoint]);
  useEffect(() => { setVisibleLimit(24); }, [route, color, material, sort, mode]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 2800); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openQuickSearch(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    setNeural([]); setApiError(''); setBusy(false);
    if (!route.query || !endpoint || !(route.page === 'compare' || route.page === 'search' && mode === 'neural')) return;
    const controller = new AbortController();
    setBusy(true);
    neuralSearch(route.query, products, endpoint, controller.signal)
      .then(results => { if (!controller.signal.aborted) setNeural(results); })
      .catch(error => { if (!controller.signal.aborted) setApiError(error instanceof Error ? error.message : 'The model request failed.'); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [route.page, route.query, endpoint, mode, retry]);

  const baseline = useMemo(() => keywordSearch(route.query, products), [route.query]);
  const activeFilters = Number(color !== 'All colours') + Number(material !== 'All materials');
  const visible = useMemo(() => {
    let results = route.page === 'saved' ? products.filter(product => saved.has(product.id)).map(product => ({ product, score: 0 })) : mode === 'neural' && route.query ? neural : baseline;
    results = results.filter(({ product }) => (route.category === 'All products' || product.category === route.category) && (color === 'All colours' || product.color === color) && (material === 'All materials' || product.material === material));
    if (sort === 'name-asc') results = [...results].sort((a, b) => a.product.name.localeCompare(b.product.name));
    if (sort === 'name-desc') results = [...results].sort((a, b) => b.product.name.localeCompare(a.product.name));
    return results;
  }, [route, saved, mode, neural, baseline, color, material, sort]);

  const toggleSave = (id: string) => { setSavedIds(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]); setToast(saved.has(id) ? 'Removed from your collection' : 'Saved to your collection'); };
  const search = (query: string) => { headerSearch.current?.close(); go(route.page === 'compare' ? 'compare' : 'search', query); };
  const category = (value: Category) => { setMode('keyword'); go('search', '', value); };
  const card = (product: Product, compact = false, rank?: number, score?: number) => <ProductCard key={product.id} product={product} saved={saved.has(product.id)} onSave={toggleSave} onOpen={setSelected} compact={compact} rank={rank} score={score}/>;

  return <>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
    <header className="site-header">
      <div className="masthead page-gutter">
        <div className="masthead-left"><button className="icon-button search-trigger" aria-label="Open product search" onClick={openQuickSearch}><Icon name="search"/></button><button className="nav-link explore-link" onClick={() => category('All products')}>Explore</button><button className="icon-button mobile-menu-button" aria-expanded={menuOpen} aria-controls="mobile-menu" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'}/></button></div>
        <button className="wordmark" onClick={() => go('home')} aria-label="Product Search home">PRODUCT SEARCH<span className="wordmark-dot"/></button>
        <div className="masthead-right"><button className={`nav-link compare-link ${route.page === 'compare' ? 'is-current' : ''}`} onClick={() => go('compare', route.query)}>Compare</button><button className={`icon-button saved-trigger ${route.page === 'saved' ? 'is-current' : ''}`} aria-label={`Saved products${savedIds.length ? `, ${savedIds.length} saved` : ''}`} onClick={() => go('saved')}><Icon name="bookmark" filled={route.page === 'saved'}/>{savedIds.length > 0 && <span className="saved-count">{savedIds.length}</span>}</button></div>
      </div>
      <nav className="category-nav" aria-label="Product categories">{categories.map(value => <button key={value} className={route.page === 'home' ? value === 'All products' ? 'is-active' : '' : route.page === 'search' && route.category === value ? 'is-active' : ''} onClick={() => category(value)}>{value}</button>)}</nav>
      {menuOpen && <nav className="mobile-menu" id="mobile-menu" aria-label="Main navigation"><button onClick={() => go('search')}>Explore products</button><button onClick={() => go('compare', route.query)}>Compare rankings</button><button onClick={() => go('saved')}>Your saved collection</button><button onClick={() => go('about')}>About the project</button></nav>}
    </header>

    <main id="main-content" tabIndex={-1}>
      {route.page === 'home' && <>
        <section className="hero">
          <img className="hero-image" src="/images/hero-watch.jpg" alt="A minimalist black watch on a pale-blue architectural surface" fetchPriority="high"/>
          <div className="hero-content page-gutter"><span className="eyebrow">EVERYDAY OBJECTS. BETTER DISCOVERED.</span><h1>Find what fits.</h1><p>Good things. A few words away.</p><SearchForm variant="hero" onSearch={search}/><div className="hero-hint"><span>Try</span>{exampleQueries.slice(0, 2).map(query => <button key={query} onClick={() => search(query)}>{query}</button>)}</div></div>
          <span className="hero-caption">A considered collection, an open search.</span>
        </section>
        <section className="catalogue-section page-gutter" aria-labelledby="catalogue-heading">
          <div className="section-heading"><div><span className="eyebrow">THE EVERYDAY EDIT</span><h2 id="catalogue-heading">A few good finds.</h2></div><div className="section-heading-end"><span className="demo-label">Demo catalogue</span><button className="text-button" onClick={() => category('All products')}>View all {products.length} products</button></div></div>
          <div className="product-grid">{products.slice(0, 4).map(product => card(product))}</div>
        </section>
        <section className="discovery-band page-gutter"><div><span className="eyebrow">START WITH WHAT YOU NEED</span><h2>Your words.<br/>Your next good find.</h2><p>Something for your desk, your daily commute,<br className="desktop-break"/> or the moments in between.</p></div><div className="discovery-queries">{exampleQueries.map(query => <button key={query} onClick={() => search(query)}><Icon name="search" size={19}/><span>{query}</span><span className="query-action">Search</span></button>)}</div></section>
      </>}

      {(route.page === 'search' || route.page === 'saved') && <section className="results-page page-gutter">
        {route.page === 'search' && <div className="results-search"><SearchForm initial={route.query} onSearch={search}/></div>}
        <div className="results-heading"><span className="eyebrow">{route.page === 'saved' ? 'YOUR PERSONAL EDIT' : route.query ? 'A LITTLE CLOSER TO WHAT YOU MEAN' : 'THE FULL COLLECTION'}</span><h1>{route.page === 'saved' ? 'Your good finds.' : route.query ? `Results for “${route.query}”` : route.category === 'All products' ? 'Find your everyday.' : route.category === 'Home' ? 'Make a little room for good design.' : route.category === 'Audio' ? 'Find your listening companion.' : route.category === 'Watches' ? 'Time, thoughtfully chosen.' : 'Take the everyday with you.'}</h1><p>{route.page === 'saved' ? 'A collection of things you want to come back to.' : 'Explore the demo catalogue.'}</p></div>
        <div className="results-toolbar"><div className="results-toolbar-left"><span className="result-count" role="status">{visible.length} {visible.length === 1 ? 'product' : 'products'}</span><span className="toolbar-divider"/><button className={`filter-toggle ${filtersOpen ? 'is-active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="product-filters"><Icon name="filter" size={18}/>Filters{activeFilters > 0 && <span className="filter-count">{activeFilters}</span>}</button></div><div className="results-toolbar-right">{route.page === 'search' && route.query && <label className="select-wrap mode-select"><span className="sr-only">Search method</span><select aria-label="Search method" value={mode} onChange={event => setMode(event.target.value as SearchMode)}><option value="keyword">Keyword search</option><option value="neural">Neural model</option></select><Icon name="chevron" size={15}/></label>}<label className="select-wrap"><span className="sr-only">Sort products</span><select aria-label="Sort products" value={sort} onChange={event => setSort(event.target.value)}><option value="relevance">{route.query ? 'Most relevant' : 'Featured order'}</option><option value="name-asc">Name: A–Z</option><option value="name-desc">Name: Z–A</option></select><Icon name="chevron" size={15}/></label><div className="view-switch"><button className={`icon-button ${!listView ? 'is-active' : ''}`} aria-label="Grid view" aria-pressed={!listView} onClick={() => setListView(false)}><Icon name="grid" size={18}/></button><button className={`icon-button ${listView ? 'is-active' : ''}`} aria-label="List view" aria-pressed={listView} onClick={() => setListView(true)}><Icon name="list" size={20}/></button></div></div></div>
        {filtersOpen && <div className="filter-panel" id="product-filters"><label>Colour<div className="select-wrap"><select aria-label="Filter by colour" value={color} onChange={event => setColor(event.target.value)}>{['All colours', ...new Set(products.map(product => product.color))].map(value => <option key={value}>{value}</option>)}</select><Icon name="chevron" size={16}/></div></label><label>Material<div className="select-wrap"><select aria-label="Filter by material" value={material} onChange={event => setMaterial(event.target.value)}>{['All materials', ...new Set(products.map(product => product.material))].map(value => <option key={value}>{value}</option>)}</select><Icon name="chevron" size={16}/></div></label><button className="text-button" onClick={() => { setColor('All colours'); setMaterial('All materials'); }}>Clear filters</button></div>}
        {route.page === 'search' && mode === 'neural' && route.query && !endpoint ? <div className="empty-state"><Icon name="spark" size={32}/><h2>Your model belongs here.</h2><p>The interface is ready for neural ranking. Connect your model in the comparison workspace when it is trained.</p><div className="empty-actions"><button className="button button--navy" onClick={() => go('compare', route.query)}>Open comparison workspace</button><button className="button button--outline" onClick={() => setMode('keyword')}>Use keyword search</button></div></div>
          : busy && mode === 'neural' ? <div className="loading-state" role="status"><span className="spinner"/>Waiting for your model’s ranking…</div>
          : apiError && mode === 'neural' ? <div className="empty-state error-state" role="alert"><h2>We couldn’t complete this search.</h2><p>{apiError}</p><button className="button button--navy" onClick={() => setRetry(value => value + 1)}>Try again</button></div>
          : visible.length ? <div className={`product-grid results-grid ${listView ? 'is-list' : ''}`}>{visible.slice(0, visibleLimit).map(({ product }) => card(product))}</div>
          : <div className="empty-state"><Icon name={route.page === 'saved' ? 'bookmark' : 'search'} size={32}/><h2>{route.page === 'saved' ? 'Make it your collection.' : 'No finds this time.'}</h2><p>{route.page === 'saved' ? 'Tap the bookmark on any product to save it here.' : 'Try fewer words, a different category, or clear your filters. This search uses the products in our demo catalogue.'}</p><button className="button button--navy" onClick={() => { setMode('keyword'); setColor('All colours'); setMaterial('All materials'); category('All products'); }}>Explore all products</button></div>}
        {visible.length > visibleLimit && !(mode === 'neural' && (busy || apiError)) && <div className="load-more"><p>Showing {Math.min(visibleLimit, visible.length)} of {visible.length} products</p><button className="button button--outline" onClick={() => setVisibleLimit(limit => limit + 24)}>Show more products</button></div>}
        <p className="catalogue-footnote">Illustrative catalogue · {route.page === 'saved' ? 'Saved on this device' : mode === 'keyword' ? 'Keyword ranking uses a lexical BM25 baseline' : endpoint ? 'Ranked by your connected service' : 'Neural model not connected'}</p>
      </section>}

      {route.page === 'compare' && <section className="compare-page page-gutter">
        <div className="workspace-heading"><div><span className="eyebrow">THE SEARCH WORKSPACE</span><h1>See the difference.</h1><p>One query. The same catalogue. Two ways to find a match.</p></div><span className="workspace-tag">{endpoint ? 'Endpoint configured' : 'Model not connected'}</span></div>
        <SearchForm initial={route.query} onSearch={search}/>
        <div className="query-suggestions"><span>Try a search</span>{exampleQueries.map(query => <button key={query} onClick={() => go('compare', query)}>{query}</button>)}</div>
        <div className="comparison-grid">
          <section className="ranking-column"><div className="ranking-heading"><div><span className="eyebrow">THE BASELINE</span><h2>Keyword search</h2></div><span className="method-tag">BM25</span></div><p className="ranking-description">Matches the words in your query to the words in each product.</p>{!route.query ? <div className="ranking-empty"><Icon name="search" size={29}/><p>Start with a query to see the keyword ranking.</p></div> : baseline.length ? <div className="ranking-list">{baseline.slice(0, 10).map(({ product, score }, index) => card(product, true, index + 1, score))}</div> : <div className="ranking-empty"><p>No keyword matches for this query.</p></div>}</section>
          <section className="ranking-column ranking-column--neural"><div className="ranking-heading"><div><span className="eyebrow">YOUR MODEL</span><h2>Neural ranking</h2></div><Icon name="spark" size={23}/></div><p className="ranking-description">A space for the ranking learned by your trained NLP model.</p>{!endpoint ? <div className="ranking-empty"><div className="neural-placeholder-icon"><Icon name="spark" size={28}/></div><h3>Ready when your model is.</h3><p>Connect your ranking endpoint below. Actual model results will appear here.</p><span className="quiet-label">No simulated neural results</span></div> : !route.query ? <div className="ranking-empty"><Icon name="search" size={29}/><p>Enter a query to call your configured model.</p></div> : busy ? <div className="ranking-empty" role="status"><span className="spinner"/><p>Your model is ranking the catalogue…</p></div> : apiError ? <div className="ranking-empty" role="alert"><h3>The endpoint didn’t respond as expected.</h3><p>{apiError}</p><button className="button button--outline" onClick={() => setRetry(value => value + 1)}>Retry request</button></div> : neural.length ? <div className="ranking-list">{neural.slice(0, 10).map(({ product, score }, index) => card(product, true, index + 1, score))}</div> : <div className="ranking-empty"><p>Your model returned no products for this query.</p></div>}</section>
        </div>
        <p className="comparison-note">Showing up to ten products per ranking method. Scores belong to their own ranking methods and are not directly comparable. <a href="/evaluation.json" target="_blank" rel="noreferrer">View measured ESCI sample results</a>.</p>
        <ConnectionPanel endpoint={endpoint} onConnect={value => { setEndpoint(value); setRetry(current => current + 1); setToast('Endpoint configured'); }} onDisconnect={() => { setEndpoint(''); setMode('keyword'); setToast('Model endpoint disconnected'); }} busy={busy}/>
      </section>}

      {route.page === 'about' && <section className="about-page page-gutter"><span className="eyebrow">A PROJECT IN PRODUCT DISCOVERY</span><h1>Everyday objects.<br/>A more considered search.</h1><p className="about-intro">Product Search is a small, independent demonstration of a bigger idea: finding the right product should begin with the words that come naturally to you.</p><div className="about-grid"><article><span className="about-marker">The experience</span><h2>Simple on the surface.</h2><p>Explore a curated sample catalogue, narrow your search, inspect the details and save the things you like. The pale-blue and coral design keeps the products in focus.</p></article><article><span className="about-marker">The experiment</span><h2>Learning what fits.</h2><p>The comparison workspace uses the same candidate catalogue for the keyword baseline and your own neural model. Neural results only appear after a real ranking service is connected.</p></article></div><div className="about-callout"><h2>A transparent starting point.</h2><p>This demo combines original sample products with a larger public prototype catalogue from DummyJSON. These are not Amazon ESCI records, and this catalogue is not a labelled ranking benchmark. The project notebook contains model training and evaluation on separate ESCI queries.</p><a className="text-link" href="https://github.com/amazon-science/esci-data" target="_blank" rel="noreferrer">Explore the ESCI research dataset</a></div><button className="button button--navy" onClick={() => go('compare')}>Visit the search workspace</button></section>}
    </main>

    <footer className="site-footer page-gutter"><div><button className="footer-wordmark" onClick={() => go('home')}>PRODUCT SEARCH<span/></button><p>A little less searching. A little more finding.</p></div><nav aria-label="Footer navigation"><button onClick={() => go('about')}>About the project</button><button onClick={() => go('compare', route.query)}>Search workspace</button><a href="/model-api.json" download>Model API</a></nav><span className="footer-note">An independent ML portfolio project.</span></footer>

    <ProductDialog product={selected} saved={selected ? saved.has(selected.id) : false} onSave={toggleSave} onClose={() => setSelected(null)}/>
    <dialog className="search-dialog" ref={headerSearch} onClick={event => { if (event.target === event.currentTarget) headerSearch.current?.close(); }} aria-labelledby="quick-search-title"><button className="icon-button dialog-close" aria-label="Close search" onClick={() => headerSearch.current?.close()}><Icon name="close"/></button><span className="eyebrow">A GOOD FIND STARTS HERE</span><h2 id="quick-search-title">What are you looking for?</h2><SearchForm initial={route.query} onSearch={search} autoFocus/><div className="quick-search-examples">{exampleQueries.map(query => <button key={query} onClick={() => search(query)}><Icon name="search" size={16}/>{query}</button>)}</div><p className="fine-print">Search shortcut: Ctrl / ⌘ K</p></dialog>
    <div className={`toast ${toast ? 'is-visible' : ''}`} role="status" aria-live="polite">{toast && <><Icon name="check" size={17}/>{toast}</>}</div>
  </>;
}
