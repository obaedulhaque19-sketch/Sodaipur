import type { Category } from '../types';
import smartwatchAudioImg from '../assets/images/cat_smartwatch_audio_1795856382902.jpg';
import menApparelImg from '../assets/images/cat_men_apparel_1795856382945.jpg';
import organicFoodsImg from '../assets/images/cat_organic_foods_1795856383555.jpg';

const SUBCATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  'audio-smart-watches': smartwatchAudioImg,
  'smart-watches': smartwatchAudioImg,
  'wireless-earbuds': smartwatchAudioImg,
  'men-clothing': menApparelImg,
  'tops-t-shirts': menApparelImg,
  'panjabi-kurta': menApparelImg,
  'polo-t-shirts': menApparelImg,
  'drop-shoulder-t-shirts': menApparelImg,
  'men-footwear': menApparelImg,
  'organic-foods': organicFoodsImg,
  'mustard-oil-ghee': organicFoodsImg,
  'pure-honey': organicFoodsImg,
};

export function resolveCategoryImage(cat: Category, allCategories: Category[]): string {
  if (cat.iconUrl && cat.iconUrl.trim()) {
    return cat.iconUrl;
  }
  if (SUBCATEGORY_FALLBACK_IMAGES[cat.slug]) {
    return SUBCATEGORY_FALLBACK_IMAGES[cat.slug];
  }
  const visited = new Set<string>([cat.categoryId]);
  let parentId = cat.parentId;
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = allCategories.find(c => c.categoryId === parentId);
    if (!parent) break;
    if (parent.iconUrl && parent.iconUrl.trim()) return parent.iconUrl;
    if (SUBCATEGORY_FALLBACK_IMAGES[parent.slug]) {
      return SUBCATEGORY_FALLBACK_IMAGES[parent.slug];
    }
    parentId = parent.parentId;
  }
  return smartwatchAudioImg;
}

export function getDisplayCategories(categories: Category[], minCount: number = 8): Category[] {
  const roots = categories.filter(c => c.level === 0);
  if (roots.length >= minCount) {
    return roots;
  }

  // Supplement with featured level 1 / 2 categories that have curated imagery & products
  const preferredSlugs = [
    'audio-smart-watches',
    'men-clothing',
    'organic-foods',
    'traditional-wear',
    'smart-watches',
    'sarees',
    'panjabi-kurta',
    'pure-honey'
  ];

  const existingIds = new Set(roots.map(r => r.categoryId));
  const extras: Category[] = [];

  for (const slug of preferredSlugs) {
    if (roots.length + extras.length >= minCount) break;
    const match = categories.find(c => c.slug === slug && !existingIds.has(c.categoryId));
    if (match) {
      extras.push(match);
      existingIds.add(match.categoryId);
    }
  }

  if (roots.length + extras.length < minCount) {
    for (const c of categories) {
      if (roots.length + extras.length >= minCount) break;
      if (!existingIds.has(c.categoryId)) {
        extras.push(c);
        existingIds.add(c.categoryId);
      }
    }
  }

  return [...roots, ...extras];
}
