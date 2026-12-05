import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "portfolio-recipes-test-"));
const previousDb = process.env.DB_PATH;
const previousOwner = process.env.ADMIN_EMAIL;
process.env.DB_PATH = join(directory, "test.db");
process.env.ADMIN_EMAIL = "owner@example.test";
const { db } = await import("../server/db");
const { default: app } = await import("../server/index");
db.run(
  "INSERT INTO users (id, email, password_hash) VALUES (1, 'owner@example.test', 'test-only'), (2, 'other@example.test', 'test-only')",
);
for (const [session, owner, expiry] of [
  ["owner-session", 1, "2999-01-01T00:00:00Z"],
  ["other-session", 2, "2999-01-01T00:00:00Z"],
  ["expired-session", 1, "2000-01-01T00:00:00Z"],
] as const)
  db.run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [
    session,
    owner,
    expiry,
  ]);
db.run(`INSERT INTO recipes (id, owner_id, title, description, servings, content) VALUES
  ('private-meal', 1, 'Private test meal', 'Test description', '4', 'PRIVATE_RECIPE_SENTINEL'),
  ('other-meal', 2, 'Other meal', 'Another user', '2', 'OTHER_PRIVATE_SENTINEL')`);

const request = (path: string, session?: string, method = "GET") =>
  app.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: session ? { Cookie: `session=${session}` } : {},
    }),
  );

afterAll(() => {
  db.close();
  rmSync(directory, { recursive: true, force: true });
  if (previousDb === undefined) delete process.env.DB_PATH;
  else process.env.DB_PATH = previousDb;
  if (previousOwner === undefined) delete process.env.ADMIN_EMAIL;
  else process.env.ADMIN_EMAIL = previousOwner;
});

test("anonymous, forged, expired and non-owner sessions cannot read private recipes", async () => {
  for (const path of ["/api/recipes", "/api/recipes/private-meal"]) {
    for (const [session, status] of [
      [undefined, 401],
      ["forged", 401],
      ["expired-session", 401],
      ["other-session", 403],
    ] as const) {
      const response = await request(path, session);
      expect(response.status).toBe(status);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(await response.text()).not.toContain("PRIVATE");
    }
  }
});

test("owner can list and read their recipe but cannot read another owner's row", async () => {
  const list = await request("/api/recipes", "owner-session");
  const items = await list.json();
  expect(items.map((item: { id: string }) => item.id)).toEqual([
    "private-meal",
  ]);
  expect(items[0].content).toBeUndefined();
  const detail = await request("/api/recipes/private-meal", "owner-session");
  expect(detail.status).toBe(200);
  expect(detail.headers.get("X-Robots-Tag")).toContain("noindex");
  expect((await detail.json()).content).toBe("PRIVATE_RECIPE_SENTINEL");
  expect(
    (await request("/api/recipes/other-meal", "owner-session")).status,
  ).toBe(404);
  expect((await request("/api/recipes/missing", "owner-session")).status).toBe(
    404,
  );
});

test("recipe endpoints fail closed without owner configuration and do not allow writes", async () => {
  delete process.env.ADMIN_EMAIL;
  try {
    expect((await request("/api/recipes", "owner-session")).status).toBe(403);
  } finally {
    process.env.ADMIN_EMAIL = "owner@example.test";
  }
  expect(
    (await request("/api/recipes/private-meal", "owner-session", "DELETE"))
      .status,
  ).toBe(404);
  expect(
    (await request("/api/recipes/private-meal", "owner-session")).status,
  ).toBe(200);
});

test("public blog routes never include recipes, even for the owner", async () => {
  for (const session of [undefined, "owner-session"]) {
    expect(await (await request("/api/blog", session)).text()).not.toContain(
      "Private test meal",
    );
    expect((await request("/api/blog/private-meal", session)).status).toBe(404);
  }
});

test("stdin import is repeatable and updates only the configured owner's recipe", async () => {
  const recipe = {
    id: "import-test",
    title: "Test recipe",
    description: "Synthetic test",
    servings: "2",
    content: "## Ingredients\n\n- Test ingredient",
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    const child = Bun.spawn(["bun", "run", "server/scripts/import-recipe.ts"], {
      env: { ...process.env },
      stdin: new Blob([JSON.stringify(recipe)]),
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(await child.exited).toBe(0);
  }
  expect(
    db
      .query("SELECT COUNT(*) AS count FROM recipes WHERE id = 'import-test'")
      .get(),
  ).toEqual({ count: 1 });
  expect(
    (await (await request("/api/recipes/import-test", "owner-session")).json())
      .content,
  ).toBe(recipe.content);
});
