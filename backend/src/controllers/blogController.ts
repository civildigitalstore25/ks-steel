import type { Request, Response } from "express";
import { execute, select } from "../db/mysql.js";
import { rowToBlog, type BlogDocument, type BlogRow, type BlogStatus } from "../models/blog.js";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function clean(value: unknown, max = 20000): string {
  return String(value ?? "").trim().slice(0, max);
}

function parseId(value: unknown): number | null {
  const id = Number(String(value ?? ""));
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function findBlog(where: string, params: unknown[]): Promise<BlogDocument | null> {
  const rows = await select<BlogRow>(`SELECT * FROM blogs WHERE ${where} LIMIT 1`, params);
  return rows[0] ? rowToBlog(rows[0]) : null;
}

async function uniqueSlug(base: string, ignoreId?: number): Promise<string> {
  const root = slugify(base) || "post";
  let candidate = root;
  let n = 2;
  for (;;) {
    const rows = await select<{ id: number }>(
      ignoreId
        ? "SELECT id FROM blogs WHERE slug = ? AND id <> ? LIMIT 1"
        : "SELECT id FROM blogs WHERE slug = ? LIMIT 1",
      ignoreId ? [candidate, ignoreId] : [candidate]
    );
    if (!rows.length) return candidate;
    candidate = `${root}-${n}`;
    n += 1;
  }
}

function readPayload(body: Record<string, unknown>, slug: string, existing?: BlogDocument) {
  const title = clean(body.title, 160);
  const excerpt = clean(body.excerpt, 320);
  const content = clean(body.content, 50000);
  const status: BlogStatus = body.status === "published" ? "published" : "draft";
  const now = new Date();
  const publishedAt = status === "published"
    ? existing?.publishedAt || now
    : existing?.publishedAt || null;

  return {
    title,
    slug,
    excerpt,
    content,
    coverImage: clean(body.coverImage, 500),
    coverImageAlt: clean(body.coverImageAlt, 180),
    metaTitle: clean(body.metaTitle, 70),
    metaDescription: clean(body.metaDescription, 200),
    status,
    authorName: clean(body.authorName, 80) || "K.S. Steel Corporation",
    publishedAt,
    updatedAt: now
  };
}

type BlogPayload = ReturnType<typeof readPayload>;

function payloadParams(post: BlogPayload): unknown[] {
  return [
    post.title,
    post.slug,
    post.excerpt,
    post.content,
    post.coverImage,
    post.coverImageAlt,
    post.metaTitle,
    post.metaDescription,
    post.status,
    post.authorName,
    post.publishedAt,
    post.updatedAt
  ];
}

function validate(post: { title: string; excerpt: string; content: string }): string | null {
  if (post.title.length < 8) return "Title should be at least 8 characters.";
  if (post.excerpt.length < 40) return "Excerpt should be at least 40 characters so search results have a useful description.";
  const articleLength = post.content.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().length;
  if (articleLength < 80) return "Write a longer article. Aim for a few short paragraphs.";
  return null;
}

export async function getPublicBlogs(_req: Request, res: Response): Promise<void> {
  try {
    const rows = await select<BlogRow>(
      "SELECT * FROM blogs WHERE status = 'published' ORDER BY published_at DESC"
    );
    res.json(rows.map(rowToBlog));
  } catch (error) {
    console.error("Error fetching blogs:", error);
    res.status(500).json({ error: "Failed to fetch blog posts." });
  }
}

export async function getPublicBlogBySlug(req: Request, res: Response): Promise<void> {
  try {
    const slug = clean(req.params.slug, 120);
    const post = await findBlog("slug = ? AND status = 'published'", [slug]);
    if (!post) {
      res.status(404).json({ error: "Blog post not found." });
      return;
    }
    res.json(post);
  } catch (error) {
    console.error("Error fetching blog:", error);
    res.status(500).json({ error: "Failed to fetch blog post." });
  }
}

export async function getAdminBlogs(_req: Request, res: Response): Promise<void> {
  try {
    const rows = await select<BlogRow>("SELECT * FROM blogs ORDER BY updated_at DESC");
    res.json(rows.map(rowToBlog));
  } catch (error) {
    console.error("Error fetching admin blogs:", error);
    res.status(500).json({ error: "Failed to fetch blog posts." });
  }
}

export async function getAdminBlogById(req: Request, res: Response): Promise<void> {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "Invalid blog id." });
      return;
    }
    const post = await findBlog("id = ?", [id]);
    if (!post) {
      res.status(404).json({ error: "Blog post not found." });
      return;
    }
    res.json(post);
  } catch (error) {
    console.error("Error fetching admin blog:", error);
    res.status(500).json({ error: "Failed to fetch blog post." });
  }
}

export async function createBlog(req: Request, res: Response): Promise<void> {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const slug = await uniqueSlug(clean(body.slug, 80) || clean(body.title, 160));
    const post = readPayload(body, slug);
    const error = validate(post);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    const createdAt = new Date();
    const result = await execute(
      `INSERT INTO blogs (title, slug, excerpt, content, cover_image, cover_image_alt, meta_title,
         meta_description, status, author_name, published_at, updated_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...payloadParams(post), createdAt]
    );
    res.status(201).json({ ...post, createdAt, _id: String(result.insertId) });
  } catch (error) {
    console.error("Error creating blog:", error);
    res.status(500).json({ error: "Failed to create blog post." });
  }
}

export async function updateBlog(req: Request, res: Response): Promise<void> {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "Invalid blog id." });
      return;
    }
    const existing = await findBlog("id = ?", [id]);
    if (!existing) {
      res.status(404).json({ error: "Blog post not found." });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const slug = await uniqueSlug(clean(body.slug, 80) || clean(body.title, 160), id);
    const post = readPayload(body, slug, existing);
    const error = validate(post);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    await execute(
      `UPDATE blogs SET title = ?, slug = ?, excerpt = ?, content = ?, cover_image = ?, cover_image_alt = ?,
         meta_title = ?, meta_description = ?, status = ?, author_name = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
      [...payloadParams(post), id]
    );
    res.json({ ...existing, ...post, _id: String(id) });
  } catch (error) {
    console.error("Error updating blog:", error);
    res.status(500).json({ error: "Failed to update blog post." });
  }
}

export async function deleteBlog(req: Request, res: Response): Promise<void> {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "Invalid blog id." });
      return;
    }
    const result = await execute("DELETE FROM blogs WHERE id = ?", [id]);
    if (!result.affectedRows) {
      res.status(404).json({ error: "Blog post not found." });
      return;
    }
    res.json({ message: "Blog post deleted." });
  } catch (error) {
    console.error("Error deleting blog:", error);
    res.status(500).json({ error: "Failed to delete blog post." });
  }
}
