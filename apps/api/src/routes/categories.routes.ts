import { Hono } from "hono";
import { z } from "zod";

type Bindings = {
  DB: D1Database;
};

const categories = new Hono<{ Bindings: Bindings }>();

const categorySchema = z.object({
  name: z.string().trim().min(2).max(50),
  icon: z.string().trim().min(1).max(50).default("tag"),
});

interface CategoryRecord {
  id: string;
  name: string;
  icon: string;
  is_system: number;
  created_at: string;
}

categories.get("/", async (c) => {
  const result = await c.env.DB
    .prepare(
      `SELECT id, name, icon, is_system, created_at
      FROM categories
      ORDER BY is_system DESC, name ASC`,
    )
    .all<CategoryRecord>();

  return c.json({
    success: true,
    data: result.results ?? [],
  });
});

categories.get("/:id", async (c) => {
  const category = await c.env.DB
    .prepare(
      `SELECT id, name, icon, is_system, created_at
      FROM categories
      WHERE id = ?`,
    )
    .bind(c.req.param("id"))
    .first<CategoryRecord>();

  if (!category) {
    return c.json(
      {
        success: false,
        error: {
          code: "CATEGORY_NOT_FOUND",
          message: "Category not found.",
        },
      },
      404,
    );
  }

  return c.json({
    success: true,
    data: category,
  });
});

categories.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid category data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  const id = `custom-${crypto.randomUUID()}`;

  try {
    await c.env.DB
      .prepare(
        `INSERT INTO categories (id, name, icon, is_system)
        VALUES (?, ?, ?, 0)`,
      )
      .bind(
        id,
        parsed.data.name,
        parsed.data.icon,
      )
      .run();

    const category = await c.env.DB
      .prepare("SELECT * FROM categories WHERE id = ?")
      .bind(id)
      .first<CategoryRecord>();

    return c.json(
      {
        success: true,
        data: category,
      },
      201,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message.includes("UNIQUE")) {
      return c.json(
        {
          success: false,
          error: {
            code: "CATEGORY_ALREADY_EXISTS",
            message: "A category with this name already exists.",
          },
        },
        409,
      );
    }

    console.error("Create category failed:", error);

    return c.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to create category.",
        },
      },
      500,
    );
  }
});

categories.delete("/:id", async (c) => {
  const id = c.req.param("id");

  const category = await c.env.DB
    .prepare("SELECT is_system FROM categories WHERE id = ?")
    .bind(id)
    .first<{ is_system: number }>();

  if (!category) {
    return c.json(
      {
        success: false,
        error: {
          code: "CATEGORY_NOT_FOUND",
          message: "Category not found.",
        },
      },
      404,
    );
  }

  if (category.is_system === 1) {
    return c.json(
      {
        success: false,
        error: {
          code: "SYSTEM_CATEGORY_PROTECTED",
          message: "System categories cannot be deleted.",
        },
      },
      409,
    );
  }

  try {
    await c.env.DB
      .prepare("DELETE FROM categories WHERE id = ?")
      .bind(id)
      .run();

    return c.json({
      success: true,
      data: {
        id,
        deleted: true,
      },
    });
  } catch (error) {
    console.error("Delete category failed:", error);

    return c.json(
      {
        success: false,
        error: {
          code: "CATEGORY_IN_USE",
          message:
            "This category is referenced by existing financial records and cannot be deleted.",
        },
      },
      409,
    );
  }
});

export default categories;