import { db, runMigrations } from "../db";

// Read private content from stdin; never bundle it into source or public assets.
const input = JSON.parse(await Bun.stdin.text());
for (const field of ["id", "title", "description", "servings", "content"]) {
  if (typeof input[field] !== "string" || !input[field].trim()) {
    throw new Error(`Recipe requires a nonempty ${field}`);
  }
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id)) {
  throw new Error("Recipe id must be a lowercase URL slug");
}
const ownerEmail = process.env.ADMIN_EMAIL;
if (!ownerEmail) throw new Error("ADMIN_EMAIL must identify the recipe owner");
runMigrations();
const owner = db
  .query("SELECT id FROM users WHERE email = ?")
  .get(ownerEmail) as { id: number } | null;
if (!owner) throw new Error("Configured owner account does not exist");

db.transaction(() => {
  const existing = db
    .query("SELECT owner_id FROM recipes WHERE id = ?")
    .get(input.id) as { owner_id: number } | null;
  if (existing && existing.owner_id !== owner.id)
    throw new Error("Recipe belongs to another user");
  db.query(
    `INSERT INTO recipes (id, owner_id, title, description, servings, content)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, description=excluded.description,
    servings=excluded.servings, content=excluded.content, updated_at=CURRENT_TIMESTAMP`,
  ).run(
    input.id,
    owner.id,
    input.title,
    input.description,
    input.servings,
    input.content,
  );
})();
console.log("Private recipe saved for the configured owner.");
