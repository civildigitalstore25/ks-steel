import type { Request, Response } from "express";
import { execute, likeEscape, select } from "../db/mysql.js";
import { rowToProduct, slugify, categoryToSlug, type ProductDocument, type ProductRow } from "../models/product.js";

/** Matches a product by its string id, its slug, or its numeric row id (`_id`). */
function idOrSlugWhere(value: string): { sql: string; params: unknown[] } {
  const pk = Number(value);
  if (Number.isInteger(pk) && pk > 0 && String(pk) === value) {
    return { sql: "(id = ? OR slug = ? OR pk = ?)", params: [value, value, pk] };
  }
  return { sql: "(id = ? OR slug = ?)", params: [value, value] };
}

async function findProduct(idOrSlug: string): Promise<ProductDocument | null> {
  const where = idOrSlugWhere(idOrSlug);
  const rows = await select<ProductRow>(`SELECT * FROM products WHERE ${where.sql} LIMIT 1`, where.params);
  return rows[0] ? rowToProduct(rows[0]) : null;
}

/** Case-insensitive "contains" across several columns (utf8mb4_unicode_ci is case-insensitive). */
function searchClause(columns: string[], search: string): { sql: string; params: unknown[] } {
  const pattern = `%${likeEscape(search)}%`;
  return {
    sql: `(${columns.map((column) => `${column} LIKE ?`).join(" OR ")})`,
    params: columns.map(() => pattern)
  };
}

// --- PUBLIC ENDPOINTS ---

export async function getPublicProducts(req: Request, res: Response): Promise<void> {
  try {
    const search = req.query.search ? String(req.query.search).trim() : "";
    const category = req.query.category ? String(req.query.category).trim() : "";
    const brand = req.query.brand ? String(req.query.brand).trim() : "";

    const where: string[] = ["is_active = 1"];
    const params: unknown[] = [];

    if (category && category !== "all") {
      where.push("(category = ? OR category_id = ?)");
      params.push(category, category);
    }

    if (brand && brand !== "all") {
      where.push("brand = ?");
      params.push(brand);
    }

    if (search !== "") {
      const clause = searchClause(["name", "brand", "category", "short_description", "description"], search);
      where.push(clause.sql);
      params.push(...clause.params);
    }

    const rows = await select<ProductRow>(
      `SELECT * FROM products WHERE ${where.join(" AND ")} ORDER BY created_at DESC`,
      params
    );
    res.json(rows.map(rowToProduct));
  } catch (error) {
    console.error("Error fetching public products:", error);
    res.status(500).json({ error: "Failed to fetch products" });
  }
}

export async function getPublicProductByIdOrSlug(req: Request, res: Response): Promise<void> {
  try {
    const product = await findProduct(String(req.params.idOrSlug || ""));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(product);
  } catch (error) {
    console.error("Error fetching product details:", error);
    res.status(500).json({ error: "Failed to fetch product details" });
  }
}

export async function getCategories(_req: Request, res: Response): Promise<void> {
  try {
    const rows = await select<{ category: string | null; total: number }>(
      "SELECT category, COUNT(*) AS total FROM products WHERE is_active = 1 GROUP BY category"
    );
    const categoryMap: Record<string, number> = {};
    rows.forEach((row) => {
      const cat = row.category || "Other Building Materials";
      categoryMap[cat] = (categoryMap[cat] || 0) + Number(row.total);
    });
    res.json(categoryMap);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
}

// --- ADMIN PROTECTED ENDPOINTS ---

export async function getAdminProducts(req: Request, res: Response): Promise<void> {
  try {
    const search = req.query.search ? String(req.query.search).trim() : "";
    const category = req.query.category ? String(req.query.category).trim() : "";

    const where: string[] = [];
    const params: unknown[] = [];

    // As before: a search term takes precedence over the category filter.
    if (search !== "") {
      const clause = searchClause(["name", "brand", "category"], search);
      where.push(clause.sql);
      params.push(...clause.params);
    } else if (category && category !== "all") {
      where.push("(category = ? OR category_id = ?)");
      params.push(category, category);
    }

    const rows = await select<ProductRow>(
      `SELECT * FROM products ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC`,
      params
    );
    res.json(rows.map(rowToProduct));
  } catch (error) {
    console.error("Error fetching admin products:", error);
    res.status(500).json({ error: "Failed to fetch admin products" });
  }
}

export async function getAdminProductById(req: Request, res: Response): Promise<void> {
  try {
    const product = await findProduct(String(req.params.id || ""));
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(product);
  } catch (error) {
    console.error("Error fetching admin product:", error);
    res.status(500).json({ error: "Failed to fetch product" });
  }
}

export async function createProduct(req: Request, res: Response): Promise<void> {
  try {
    const {
      name,
      brand,
      brandLogo,
      category,
      shortDescription,
      description,
      image,
      imageAlt,
      gallery,
      specifications,
      isActive,
      isPopular,
      isPlaceholder,
      verificationNote
    } = req.body || {};

    if (!name || !String(name).trim()) {
      res.status(400).json({ error: "Product name is required." });
      return;
    }

    if (!category || !String(category).trim()) {
      res.status(400).json({ error: "Category is required." });
      return;
    }

    let slug = slugify(String(name));
    // Ensure slug uniqueness
    const clash = await select<{ pk: number }>("SELECT pk FROM products WHERE slug = ? OR id = ? LIMIT 1", [slug, slug]);
    if (clash.length) {
      slug = `${slug}-${Date.now()}`;
    }

    const now = new Date();
    const newProduct: Omit<ProductDocument, "_id"> = {
      id: slug,
      slug,
      name: String(name).trim(),
      brand: brand ? String(brand).trim() : "Unspecified",
      brandLogo: brandLogo ? String(brandLogo).trim() : undefined,
      category: String(category).trim(),
      categoryId: categoryToSlug(String(category).trim()),
      shortDescription: shortDescription ? String(shortDescription).trim() : String(description || "").slice(0, 120),
      description: description ? String(description).trim() : String(shortDescription || name).trim(),
      image: image ? String(image).trim() : "/images/products/steel-tmt-bars.jpg",
      imageAlt: imageAlt ? String(imageAlt).trim() : `${name} product photograph`,
      gallery: Array.isArray(gallery) ? gallery : [],
      specifications: typeof specifications === "object" && specifications !== null ? specifications : {},
      isActive: typeof isActive === "boolean" ? isActive : true,
      isPopular: Boolean(isPopular),
      isPlaceholder: Boolean(isPlaceholder),
      verificationNote: verificationNote ? String(verificationNote).trim() : undefined,
      createdAt: now,
      updatedAt: now
    };

    const result = await execute(
      `INSERT INTO products (id, slug, name, brand, brand_logo, category, category_id, short_description,
         description, image, image_alt, gallery, specifications, is_active, is_popular, is_placeholder,
         verification_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newProduct.id,
        newProduct.slug,
        newProduct.name,
        newProduct.brand ?? null,
        newProduct.brandLogo ?? null,
        newProduct.category,
        newProduct.categoryId,
        newProduct.shortDescription,
        newProduct.description,
        newProduct.image,
        newProduct.imageAlt ?? null,
        JSON.stringify(newProduct.gallery ?? []),
        JSON.stringify(newProduct.specifications ?? {}),
        newProduct.isActive ? 1 : 0,
        newProduct.isPopular ? 1 : 0,
        newProduct.isPlaceholder ? 1 : 0,
        newProduct.verificationNote ?? null,
        now,
        now
      ]
    );
    res.status(201).json({
      message: "Product created successfully",
      product: { ...newProduct, _id: String(result.insertId) }
    });
  } catch (error) {
    console.error("Create Product Error:", error);
    res.status(500).json({ error: "Failed to create product" });
  }
}

export async function updateProduct(req: Request, res: Response): Promise<void> {
  try {
    const existing = await findProduct(String(req.params.id || ""));
    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const {
      name,
      brand,
      brandLogo,
      category,
      shortDescription,
      description,
      image,
      imageAlt,
      gallery,
      specifications,
      isActive,
      isPopular,
      isPlaceholder,
      verificationNote
    } = req.body || {};

    const sets: string[] = ["updated_at = ?"];
    const params: unknown[] = [new Date()];
    const set = (column: string, value: unknown) => {
      sets.push(`${column} = ?`);
      params.push(value);
    };

    if (name && String(name).trim()) set("name", String(name).trim());
    if (brand !== undefined) set("brand", String(brand).trim());
    if (brandLogo !== undefined) set("brand_logo", String(brandLogo).trim());
    if (category && String(category).trim()) {
      set("category", String(category).trim());
      set("category_id", categoryToSlug(String(category).trim()));
    }
    if (shortDescription !== undefined) set("short_description", String(shortDescription).trim());
    if (description !== undefined) set("description", String(description).trim());
    if (image !== undefined) set("image", String(image).trim());
    if (imageAlt !== undefined) set("image_alt", String(imageAlt).trim());
    if (Array.isArray(gallery)) set("gallery", JSON.stringify(gallery));
    if (typeof specifications === "object" && specifications !== null) set("specifications", JSON.stringify(specifications));
    if (typeof isActive === "boolean") set("is_active", isActive ? 1 : 0);
    if (typeof isPopular === "boolean") set("is_popular", isPopular ? 1 : 0);
    if (typeof isPlaceholder === "boolean") set("is_placeholder", isPlaceholder ? 1 : 0);
    if (verificationNote !== undefined) set("verification_note", String(verificationNote).trim());

    const pk = Number(existing._id);
    await execute(`UPDATE products SET ${sets.join(", ")} WHERE pk = ?`, [...params, pk]);

    const rows = await select<ProductRow>("SELECT * FROM products WHERE pk = ? LIMIT 1", [pk]);
    res.json({ message: "Product updated successfully", product: rows[0] ? rowToProduct(rows[0]) : null });
  } catch (error) {
    console.error("Update Product Error:", error);
    res.status(500).json({ error: "Failed to update product" });
  }
}

export async function deleteProduct(req: Request, res: Response): Promise<void> {
  try {
    const where = idOrSlugWhere(String(req.params.id || ""));
    const result = await execute(`DELETE FROM products WHERE ${where.sql} LIMIT 1`, where.params);

    if (result.affectedRows === 0) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete Product Error:", error);
    res.status(500).json({ error: "Failed to delete product" });
  }
}
