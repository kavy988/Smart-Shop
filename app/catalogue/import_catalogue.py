#!/usr/bin/env python3
"""Import a bounded demo catalogue with small, real product photographs.

Run from any directory: python3 app/catalogue/import_catalogue.py
Only public DummyJSON product fields are requested. Prices, reviews and customer
data are deliberately excluded. The downloaded products are demo records from DummyJSON and a curated historical
Best Buy snapshot, separate from ESCI training data and trained-model output.
"""

import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import re
import time
import urllib.request

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
# The source CDN sometimes returns this HTTP-200 'Image Unavailable' placeholder.
UNAVAILABLE_PHOTO_HASHES = {'529428d2376a20c14412a928017fd5e4fd911ab96ec525989c53cdbb9923ef09'}
UNAVAILABLE_SOURCE_PHOTO_HASHES = {'fc4e3b30de38b60418c0cdc9d37cddb629f32003f827289a8f2ea997ca1e5552'}
PHOTO_CACHE = {}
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
                content = response.read(8_000_001)
                if len(content) > 8_000_000:
                    raise ValueError("Source response exceeds the importer size limit")
                return content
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


def compact_photo(content):
    """Ordinary product photos: at most 400px, WebP, and 45 KB per image."""
    with Image.open(io.BytesIO(content)) as original:
        photo = ImageOps.exif_transpose(original).convert('RGBA')
        photo.thumbnail((400, 400), Image.Resampling.LANCZOS)
        edge = max(photo.size)
        if edge < 80:
            raise ValueError('Product photo is too small to identify the item')
        square = Image.new('RGB', (edge, edge), 'white')
        square.paste(photo, ((edge - photo.width) // 2, (edge - photo.height) // 2), photo)
        for quality in (74, 64, 54, 44):
            buffer = io.BytesIO()
            square.save(buffer, format='WEBP', quality=quality, method=4)
            result = buffer.getvalue()
            if len(result) <= 45_000:
                return result, edge
    raise ValueError('Product photo exceeds the compact image budget')


def normalize_and_download(product):
    extra = 'sku' in product
    identifier = ('bb-' + str(product['sku'])) if extra else ('demo-' + str(product['id']))
    filename = identifier + '.webp'
    category = product['category'] if extra else category_for(product)
    category_slug = category.lower().replace(' ', '-')
    image_path = ROOT / 'public' / 'images' / 'catalogue' / category_slug / filename
    image_path.parent.mkdir(parents=True, exist_ok=True)
    cached = PHOTO_CACHE.get(identifier, {})
    image_content = image_path.read_bytes() if image_path.is_file() else b''
    if cached.get('thumbnail_url') == product['thumbnail'] and image_content and hashlib.sha256(image_content).hexdigest() == cached.get('sha256') and len(image_content) <= 45_000 and max(cached.get('width', 9999), cached.get('height', 9999)) <= 400:
        edge = cached['width']
        source_sha256 = cached['source_photo_sha256']
    else:
        source_content = fetch_bytes(product['thumbnail'])
        image_content, edge = compact_photo(source_content)
        source_sha256 = hashlib.sha256(source_content).hexdigest()
    if source_sha256 in UNAVAILABLE_SOURCE_PHOTO_HASHES or hashlib.sha256(image_content).hexdigest() in UNAVAILABLE_PHOTO_HASHES:
        raise ValueError('The source returned an unavailable-photo placeholder')
    image_path.write_bytes(image_content)
    title = product['title']
    description = product.get('description', '')
    source_category = product['source_category'].rsplit(' / ', 1)[-1] if extra else humanize(product['category'])
    brand = product.get('brand', '').strip()
    source_text = title + ' ' + description
    normalized = {
        'id': identifier,
        'name': title,
        'category': product['category'] if extra else category_for(product),
        'image': '/images/catalogue/' + category_slug + '/' + filename,
        'description': description,
        'subtitle': ' · '.join(part for part in (brand, source_category) if part),
        'color': mentioned_value(source_text, COLORS),
        'material': mentioned_value(source_text, MATERIALS),
        'details': ([f'Brand: {brand}'] if brand else []) + [f'Source category: {source_category}'],
    }
    provenance = {
        'id': identifier,
        'provider': 'Best Buy Open Data Set' if extra else 'DummyJSON',
        'source_id': product['sku'] if extra else product['id'],
        'source_category': product.get('source_category', product['category']),
        'thumbnail_url': product['thumbnail'],
        'local_image': normalized['image'],
        'source_photo_sha256': source_sha256,
        'sha256': hashlib.sha256(image_content).hexdigest(),
        'width': edge, 'height': edge, 'bytes': len(image_content),
    }
    return normalized, provenance


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--max-products', type=int, default=1992)
    args = parser.parse_args()
    if not 1 <= args.max_products <= 1992:
        parser.error('--max-products must be between 1 and 1992 (plus eight featured items)')
    raw_data = fetch_bytes(SOURCE_URL)
    data = json.loads(raw_data)
    products = data['products']
    selected = select_products(products, args.max_products)
    additional = json.loads((ROOT / 'catalogue' / 'additional-products.json').read_text())
    selected += additional['products'][:max(0, args.max_products - len(selected))]
    print(f"Selected {len(selected)} products from DummyJSON and the curated public catalogue", flush=True)
    (ROOT / 'public' / 'images' / 'catalogue').mkdir(parents=True, exist_ok=True)
    (ROOT / 'src' / 'data').mkdir(parents=True, exist_ok=True)
    (ROOT / 'catalogue').mkdir(parents=True, exist_ok=True)
    cache_path = ROOT / 'catalogue' / 'source.json'
    if cache_path.is_file():
        PHOTO_CACHE.update({row['id']: row for row in json.loads(cache_path.read_text()).get('products', [])})
    imported, provenance, failed = [], [], []
    with ThreadPoolExecutor(max_workers=8) as pool:
        jobs = {pool.submit(normalize_and_download, product): product for product in selected}
        for future in as_completed(jobs):
            product = jobs[future]
            try:
                normalized, attribution = future.result()
                imported.append(normalized)
                provenance.append(attribution)
                if len(imported) % 250 == 0:
                    print(f'Downloaded {len(imported)}/{len(selected)} product thumbnails', flush=True)
            except Exception as error:
                failed.append({'source_id': product.get('sku', product.get('id')), 'error': str(error)})
    if failed:
        raise SystemExit('Catalogue not replaced because some photos failed: ' + json.dumps(failed))
    imported.sort(key=lambda product: (product['id'].split('-')[0], int(product['id'].split('-')[1])))
    provenance.sort(key=lambda product: product['id'])
    normalized_path = ROOT / 'src' / 'data' / 'expanded-catalogue.json'
    normalized_path.write_text(json.dumps(imported, indent=2, ensure_ascii=False) + '\n')
    metadata = {
        'provider': 'DummyJSON + Best Buy Open Data Set',
        'source_url': SOURCE_URL,
        'documentation_url': 'https://dummyjson.com/docs/products',
        'data_kind': 'Search-demo catalogue combining synthetic DummyJSON products and historical public Best Buy records; separate from ESCI and model training.',
        'attribution': 'Product records and photos from DummyJSON and the Best Buy Open Data Set. Full source and license details are recorded below.',
        'sources': [{'provider': 'DummyJSON', 'url': 'https://dummyjson.com/docs/products', 'source_product_count': data.get('total', len(products))}, {key: value for key, value in additional.items() if key != 'products'}],
        'photo_policy': {'format': 'WebP', 'max_edge_px': 400, 'max_bytes': 45000, 'upscale': False, 'layout': 'White square, full product visible'},
        'imported_at': datetime.now(timezone.utc).isoformat(),
        'requested_fields': ['id', 'title', 'description', 'category', 'thumbnail', 'brand', 'tags'],
        'source_response_sha256': hashlib.sha256(raw_data).hexdigest(),
        'source_product_count': data.get('total', len(products)) + additional['source_product_count'],
        'selected_product_count': len(selected),
        'imported_product_count': len(imported),
        'category_counts': dict(sorted(Counter(product['category'] for product in imported).items())),
        'max_products': args.max_products,
        'selection': 'DummyJSON mapped categories plus a curated, varied selection from the public snapshot; no repeated IDs, names, or source image URLs in the additional set.',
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
