import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Convert a menu item or category name into a URL-safe slug.
 */
export function slugifyMenuText(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Ensure a menu item slug is unique in `menu_items` before insert/update.
 * If `desiredSlug` is already taken by another item, appends the category slug
 * or an incrementing numeric suffix (`-2`, `-3`, ...) so cross-category items
 * like Happy Hour vs. Sides never fail with a duplicate-slug error.
 */
export async function ensureUniqueMenuItemSlug(
  supabase: SupabaseClient,
  desiredSlug: string,
  categoryId?: string,
  excludeItemId?: string
): Promise<string> {
  const baseSlug = slugifyMenuText(desiredSlug) || `item-${Date.now()}`;

  const isSlugTaken = async (candidate: string): Promise<boolean> => {
    let query = supabase
      .from('menu_items')
      .select('id')
      .eq('slug', candidate)
      .limit(1);

    if (excludeItemId) {
      query = query.neq('id', excludeItemId);
    }

    const { data } = await query;
    return Boolean(data && data.length > 0);
  };

  if (!(await isSlugTaken(baseSlug))) {
    return baseSlug;
  }

  // Try appending category slug first (e.g. "onion-rings-happy-hour")
  if (categoryId) {
    const { data: cat } = await supabase
      .from('menu_categories')
      .select('slug')
      .eq('id', categoryId)
      .single();

    if (cat?.slug) {
      const catCandidate = `${baseSlug}-${slugifyMenuText(cat.slug)}`;
      if (!(await isSlugTaken(catCandidate))) {
        return catCandidate;
      }
    }
  }

  // Fallback to numeric suffixes
  for (let i = 2; i <= 50; i++) {
    const candidate = `${baseSlug}-${i}`;
    if (!(await isSlugTaken(candidate))) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now()}`;
}

/**
 * Trigger non-blocking on-demand revalidation on the customer-facing website.
 */
export function revalidateWebsitePath(path: string = '/menu'): void {
  if (typeof window === 'undefined') return;
  fetch(`/api/revalidate-website?path=${encodeURIComponent(path)}`, {
    method: 'POST',
  }).catch(() => {
    // Non-blocking; ISR fallback still refreshes within 60s
  });
}
