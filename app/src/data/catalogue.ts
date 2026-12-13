import type { Product } from '../types';
import expandedCatalogue from './expanded-catalogue.json';

export const featuredProducts: Product[] = [
  {
    id: 'watch-noir', name: 'The Everyday Watch', category: 'Watches', image: '/images/watch-black.webp',
    description: 'A minimal black analog watch with a clean round dial and a woven metal strap. An understated everyday timepiece for work and weekends.',
    subtitle: 'Matte black · Analog', color: 'Black', material: 'Stainless steel',
    details: ['Minimal round face', 'Woven metal strap', 'Clean, unnumbered dial', 'Everyday design'],
  },
  {
    id: 'audio-studio', name: 'Studio Wireless', category: 'Audio', image: '/images/headphones-blue.webp',
    description: 'Slate-blue wireless over-ear headphones with a cushioned headband and soft ear cups. Made for a focused listening setup at a desk or on the move.',
    subtitle: 'Slate blue · Over-ear', color: 'Blue', material: 'Mixed materials',
    details: ['Over-ear design', 'Wireless listening', 'Cushioned headband', 'Slate-blue finish'],
  },
  {
    id: 'home-task', name: 'The Task Light', category: 'Home', image: '/images/desk-lamp.webp',
    description: 'A charcoal adjustable desk lamp with a directional shade. A simple reading light for your home office, study table or bedside workspace.',
    subtitle: 'Charcoal · Adjustable', color: 'Black', material: 'Metal',
    details: ['Directional shade', 'Adjustable design', 'Desk-friendly footprint', 'Charcoal finish'],
  },
  {
    id: 'bag-commuter', name: 'Everyday Carry', category: 'Accessories', image: '/images/backpack-blue.webp',
    description: 'A slate-blue everyday backpack with a clean silhouette, front pocket and shoulder straps. A practical bag for commuting, campus and daily essentials.',
    subtitle: 'Slate blue · Backpack', color: 'Blue', material: 'Fabric',
    details: ['Everyday backpack', 'Front storage pocket', 'Shoulder straps', 'Clean fabric silhouette'],
  },
  {
    id: 'watch-silver', name: 'The Silver Dial', category: 'Watches', image: '/images/watch-silver.webp',
    description: 'A brushed silver analog wristwatch with a round face and a minimalist stainless-steel design. An understated metal watch for an everyday outfit.',
    subtitle: 'Silver · Analog', color: 'Silver', material: 'Stainless steel',
    details: ['Brushed silver finish', 'Round analog face', 'Minimal detailing', 'Stainless-steel design'],
  },
  {
    id: 'audio-pocket', name: 'Pocket Wireless', category: 'Audio', image: '/images/earbuds-white.webp',
    description: 'White wireless earbuds with a compact carrying and charging case. A small in-ear alternative to over-ear headphones for everyday listening.',
    subtitle: 'White · In-ear', color: 'White', material: 'Mixed materials',
    details: ['Wireless earbuds', 'Compact case', 'In-ear design', 'White finish'],
  },
  {
    id: 'home-dome', name: 'The Quiet Light', category: 'Home', image: '/images/lamp-sage.webp',
    description: 'A soft sage-green dome table lamp with a sculptural silhouette. A decorative light for a reading corner, bedside table or a calmer desk setup.',
    subtitle: 'Sage green · Table lamp', color: 'Green', material: 'Metal',
    details: ['Dome-shaped shade', 'Sage-green finish', 'Table lamp design', 'Sculptural silhouette'],
  },
  {
    id: 'bag-weekender', name: 'The Daypack', category: 'Accessories', image: '/images/backpack-sand.webp',
    description: 'A light neutral travel backpack with a compact shape. An everyday bag for a day out, a short trip or carrying your personal essentials.',
    subtitle: 'Light neutral · Backpack', color: 'Neutral', material: 'Fabric',
    details: ['Compact daypack', 'Travel-friendly shape', 'Shoulder straps', 'Light neutral fabric'],
  },
];

export const products: Product[] = [...featuredProducts, ...expandedCatalogue as Product[]];
export const exampleQueries = ['minimal black watch', 'wireless headphones', 'desk lamp', 'everyday backpack'];

// Show a mix of categories on the home page as well as in the catalogue.
export const catalogueHighlights: Product[] = [
  featuredProducts[0],
  featuredProducts[1],
  ...['Fashion', 'Appliances', 'Music', 'Toys', 'Pets', 'Outdoor']
    .map(category => products.find(product => product.category === category))
    .filter((product): product is Product => product !== undefined),
];
