#!/usr/bin/env python3
"""Import a bounded, reproducible synthetic demo catalogue and its real thumbnails.

Run from any directory: python3 app/catalogue/import_catalogue.py
Only public DummyJSON product fields are requested. Prices, reviews and customer
data are deliberately excluded. The downloaded products are prototype data, not
the ESCI training dataset or output from a trained model.
"""

import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SOURCE_URL = 'https://dummyjson.com/products?limit=0&select=title,description,category,thumbnail,brand,tags'
CATEGORY_MAP = {
    'mens-watches': 'Watches',
    'womens-watches': 'Watches',
    'furniture': 'Home',
    'home-decoration': 'Home',
    'kitchen-accessories': 'Home',
    'laptops': 'Tech',
    'smartphones': 'Tech',
    'tablets': 'Tech',
    'mobile-accessories': 'Tech',
    'womens-bags': 'Accessories',
    'sunglasses': 'Accessories',
    'womens-jewellery': 'Accessories',
    'sports-accessories': 'Sports',
    'beauty': 'Beauty',
    'fragrances': 'Beauty',
    'skin-care': 'Beauty',
    'groceries': 'Groceries',
    'mens-shirts': 'Fashion',
    'mens-shoes': 'Fashion',
    'womens-dresses': 'Fashion',
    'womens-shoes': 'Fashion',
    'tops': 'Fashion',
}
COLORS = (
    'rose gold', 'space gray', 'space grey', 'midnight blue', 'navy blue',
    'black', 'white', 'blue', 'red', 'green', 'yellow', 'purple', 'pink',
    'orange', 'brown', 'gray', 'grey', 'silver', 'gold', 'beige', 'navy',
    'teal', 'turquoise', 'lavender', 'maroon',
)
MATERIALS = (
    'stainless steel', 'sterling silver', 'gold-plated', 'gold plated',
    'solid wood', 'genuine leather', 'faux leather', 'rose gold',
    'aluminium', 'aluminum', 'ceramic', 'porcelain', 'silicone',
    'leather', 'cotton', 'polyester', 'nylon', 'plastic', 'glass',
    'wooden', 'wood', 'steel', 'metal', 'silver', 'gold',
)


def fetch_bytes(url):
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'ProductSearchDemoImporter/1.0'})
            with urllib.request.urlopen(request, timeout=35) as response:
                return response.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def humanize(value):
    return value.replace('-', ' ').title()


def mentioned_value(text, values):
    for value in values:
        if re.search(r'(?<!\w)' + re.escape(value) + r'(?!\w)', text, flags=re.I):
            return value.title()
    return 'Not specified'


def category_for(product):
    category = CATEGORY_MAP.get(product.get('category'))
    if product.get('category') == 'mobile-accessories':
        text = product.get('title', '') + ' ' + product.get('description', '')
        if re.search(r'\b(headphones?|earbuds?|earphones?|speakers?)\b', text, re.I):
            return 'Audio'
    return category


def select_products(products, limit):
    grouped = defaultdict(list)
    for product in products:
        category = category_for(product)
        if category and product.get('thumbnail'):
            grouped[category].append(product)
    selected = []
    groups = [grouped[key] for key in sorted(grouped)]
    while groups and len(selected) < limit:
        remaining = []
        for group in groups:
            if len(selected) >= limit:
                break
            selected.append(group.pop(0))
            if group:
                remaining.append(group)
        groups = remaining
    return sorted(selected, key=lambda product: product['id'])


def image_extension(content):
    if content.startswith(b'\x89PNG\r\n\x1a\n'):
        return '.png'
    if content.startswith(b'\xff\xd8\xff'):
        return '.jpg'
    if content.startswith(b'RIFF') and content[8:12] == b'WEBP':
        return '.webp'
    if content.startswith((b'GIF87a', b'GIF89a')):
        return '.gif'
    raise ValueError('Thumbnail response is not a recognized image')


def normalize_and_download(product):
    image_content = fetch_bytes(product['thumbnail'])
    filename = 'demo-' + str(product['id']) + image_extension(image_content)
    image_path = ROOT / 'public' / 'images' / 'catalogue' / filename
    image_path.write_bytes(image_content)
    title = product['title']
    description = product.get('description', '')
    source_category = humanize(product['category'])
    brand = product.get('brand', '').strip()
    source_text = title + ' ' + description
    normalized = {
        'id': 'demo-' + str(product['id']),
        'name': title,
        'category': category_for(product),
        'image': '/images/catalogue/' + filename,
        'description': description,
        'subtitle': ' · '.join(part for part in (brand, source_category) if part),
        'color': mentioned_value(source_text, COLORS),
        'material': mentioned_value(source_text, MATERIALS),
        'details': ([f'Brand: {brand}'] if brand else []) + [f'Source category: {source_category}'],
    }
    provenance = {
        'id': normalized['id'],
        'source_id': product['id'],
        'source_category': product['category'],
        'thumbnail_url': product['thumbnail'],
        'local_image': normalized['image'],
        'sha256': hashlib.sha256(image_content).hexdigest(),
    }
    return normalized, provenance


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--max-products', type=int, default=480)
    args = parser.parse_args()
    if args.max_products < 1:
        parser.error('--max-products must be positive')
    raw_data = fetch_bytes(SOURCE_URL)
    data = json.loads(raw_data)
    products = data['products']
    selected = select_products(products, args.max_products)
    print(f"Source products: {data.get('total', len(products))}; selected: {len(selected)}", flush=True)
    (ROOT / 'public' / 'images' / 'catalogue').mkdir(parents=True, exist_ok=True)
    (ROOT / 'src' / 'data').mkdir(parents=True, exist_ok=True)
    (ROOT / 'catalogue').mkdir(parents=True, exist_ok=True)
    imported, provenance, failed = [], [], []
    with ThreadPoolExecutor(max_workers=8) as pool:
        jobs = {pool.submit(normalize_and_download, product): product for product in selected}
        for future in as_completed(jobs):
            product = jobs[future]
            try:
                normalized, attribution = future.result()
                imported.append(normalized)
                provenance.append(attribution)
                if len(imported) % 20 == 0:
                    print(f'Downloaded {len(imported)}/{len(selected)} product thumbnails', flush=True)
            except Exception as error:
                failed.append({'source_id': product['id'], 'error': str(error)})
    imported.sort(key=lambda product: int(product['id'].split('-')[1]))
    provenance.sort(key=lambda product: product['source_id'])
    normalized_path = ROOT / 'src' / 'data' / 'expanded-catalogue.json'
    normalized_path.write_text(json.dumps(imported, indent=2, ensure_ascii=False) + '\n')
    metadata = {
        'provider': 'DummyJSON',
        'source_url': SOURCE_URL,
        'documentation_url': 'https://dummyjson.com/docs/products',
        'data_kind': 'Synthetic public prototype catalogue, not ESCI training data or trained-model output',
        'attribution': 'Product titles, descriptions, brands and thumbnail images provided by DummyJSON.',
        'imported_at': datetime.now(timezone.utc).isoformat(),
        'requested_fields': ['id', 'title', 'description', 'category', 'thumbnail', 'brand', 'tags'],
        'source_response_sha256': hashlib.sha256(raw_data).hexdigest(),
        'source_product_count': data.get('total', len(products)),
        'selected_product_count': len(selected),
        'imported_product_count': len(imported),
        'category_counts': dict(sorted(Counter(product['category'] for product in imported).items())),
        'max_products': args.max_products,
        'selection': 'Round-robin across mapped categories, sorted by source ID after selection.',
        'category_mapping': CATEGORY_MAP,
        'mobile_accessories_audio_rule': 'Title/description explicitly mentions headphones, earbuds, earphones or speakers.',
        'attribute_policy': 'Color/material populated only from a literal matching term in the source title or description; otherwise Not specified.',
        'excluded_fields': ['prices', 'ratings', 'reviews', 'customer data'],
        'products': provenance,
        'failed_downloads': failed,
    }
    (ROOT / 'catalogue' / 'source.json').write_text(json.dumps(metadata, indent=2, ensure_ascii=False) + '\n')
    print(json.dumps({'imported': len(imported), 'categories': metadata['category_counts'], 'failed': len(failed)}), flush=True)
    if not imported:
        raise SystemExit('No products imported')


if __name__ == '__main__':
    main()
