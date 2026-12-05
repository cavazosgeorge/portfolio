import { Hono } from "hono";
import { db } from "../db";
import { isOwner } from "../auth";
import { requireAuth } from "../middleware/auth";

const recipes = new Hono<{
  Variables: { user: { id: number; email: string } };
}>();

// Protect every response, including errors, from shared/browser caches.
recipes.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  c.header("Vary", "Cookie");
  c.header("X-Robots-Tag", "noindex, nofollow, noarchive");
  await next();
});
recipes.use("*", requireAuth);
recipes.use("*", async (c, next) => {
  if (!isOwner(c.get("user"))) {
    return c.json({ error: "Forbidden" }, 403);
  }
  await next();
});

recipes.get("/", (c) =>
  c.json(
    db
      .query(
        `SELECT id, title, description, servings, created_at, updated_at
   FROM recipes WHERE owner_id = ? ORDER BY created_at DESC, id`,
      )
      .all(c.get("user").id),
  ),
);

recipes.get("/:id", (c) => {
  const recipe = db
    .query(
      `SELECT id, title, description, servings, content, created_at, updated_at
     FROM recipes WHERE id = ? AND owner_id = ?`,
    )
    .get(c.req.param("id"), c.get("user").id);
  return recipe ? c.json(recipe) : c.json({ error: "Recipe not found" }, 404);
});

export { recipes };
