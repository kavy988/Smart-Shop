import type { Product } from '../types';
import { Icon } from './Icon';

export function ProductCard({ product, saved, onSave, onOpen, compact = false, rank, score }: { product: Product; saved: boolean; onSave: (id: string) => void; onOpen: (product: Product) => void; compact?: boolean; rank?: number; score?: number }) {
  return <article className={`product-card ${compact ? 'product-card--compact' : ''}`}>
    <div className="product-photo">
      <button className="product-open" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}>
        <img src={product.image} alt={product.name} loading="lazy" width="400" height="400" decoding="async"/>
      </button>
      <button className={`save-button ${saved ? 'is-saved' : ''}`} aria-label={`${saved ? 'Unsave' : 'Save'} ${product.name}`} aria-pressed={saved} onClick={() => onSave(product.id)}><Icon name="bookmark" size={20} filled={saved}/></button>
      {rank !== undefined && <span className="rank-label">{rank}</span>}
    </div>
    <div className="product-info">
      <button className="product-title" onClick={() => onOpen(product)}>{product.name}</button>
      <p>{product.subtitle}</p>
      {score !== undefined && <span className="score-label">Score {score.toFixed(3)}</span>}
    </div>
  </article>;
}
