import { parseJson } from "../db/mysql.js";

export const ALLOWED_CATEGORIES = [
  "Steel",
  "Cement",
  "MS Pipe",
  "Paint",
  "Power Tools",
  "Roofing Sheets",
  "Motor Pumps",
  "Bathware and Fittings",
  "Electrical",
  "Hardware",
  "AAC Blocks",
  "Kadappa Stone",
  "Fencing"
] as const;

export type CategoryName = typeof ALLOWED_CATEGORIES[number];

/** API shape (unchanged from the MongoDB version; `_id` is the row id as a string). */
export interface ProductDocument {
  _id?: string;
  id: string; // URL-friendly string ID or slug
  name: string;
  slug: string;
  brand?: string;
  brandLogo?: string;
  category: CategoryName | string;
  categoryId: string;
  shortDescription: string;
  description: string;
  image: string;
  imageAlt?: string;
  gallery?: string[];
  specifications?: Record<string, string>;
  isActive: boolean;
  isPopular?: boolean;
  isPlaceholder?: boolean;
  verificationNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function categoryToSlug(category: string): string {
  const map: Record<string, string> = {
    "Steel": "steel",
    "Cement": "cement",
    "MS Pipe": "ms-pipe",
    "Paint": "paint",
    "Power Tools": "power-tools",
    "Roofing Sheets": "roofing-sheets",
    "Motor Pumps": "motor-pumps",
    "Bathware and Fittings": "bathware-fittings",
    "Electrical": "electrical",
    "Hardware": "hardware",
    "AAC Blocks": "aac-blocks",
    "Kadappa Stone": "kadappa-stone",
    "Fencing": "fencing"
  };
  return map[category] || slugify(category);
}

export interface ProductRow {
  pk: number;
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  brand_logo: string | null;
  category: string;
  category_id: string;
  short_description: string;
  description: string;
  image: string;
  image_alt: string | null;
  gallery: string | null;
  specifications: string | null;
  is_active: number;
  is_popular: number;
  is_placeholder: number;
  verification_note: string | null;
  created_at: Date;
  updated_at: Date;
}

export function rowToProduct(row: ProductRow): ProductDocument {
  return {
    _id: String(row.pk),
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand ?? undefined,
    brandLogo: row.brand_logo ?? undefined,
    category: row.category,
    categoryId: row.category_id,
    shortDescription: row.short_description,
    description: row.description,
    image: row.image,
    imageAlt: row.image_alt ?? undefined,
    gallery: parseJson<string[]>(row.gallery, []),
    specifications: parseJson<Record<string, string>>(row.specifications, {}),
    isActive: Boolean(row.is_active),
    isPopular: Boolean(row.is_popular),
    isPlaceholder: Boolean(row.is_placeholder),
    verificationNote: row.verification_note ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
