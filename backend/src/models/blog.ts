export type BlogStatus = "draft" | "published";

/** API shape (unchanged from the MongoDB version; `_id` is the row id as a string). */
export interface BlogDocument {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  coverImageAlt?: string;
  metaTitle?: string;
  metaDescription?: string;
  status: BlogStatus;
  authorName: string;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BlogRow {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string | null;
  cover_image_alt: string | null;
  meta_title: string | null;
  meta_description: string | null;
  status: BlogStatus;
  author_name: string;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export function rowToBlog(row: BlogRow): BlogDocument {
  return {
    _id: String(row.id),
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content: row.content,
    coverImage: row.cover_image ?? "",
    coverImageAlt: row.cover_image_alt ?? "",
    metaTitle: row.meta_title ?? "",
    metaDescription: row.meta_description ?? "",
    status: row.status,
    authorName: row.author_name,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
