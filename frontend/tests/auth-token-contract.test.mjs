import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const api = readFileSync("src/api.ts", "utf8");
const main = readFileSync("../backend/main.py", "utf8");
const models = readFileSync("../backend/models.py", "utf8");
const migration = readFileSync("../backend/migrations/versions/0007_auth_tokens.py", "utf8");

test("auth 401s fail cleanly instead of recursing into a token refresh", () => {
  // apiBase already contains /api, so auth paths are "/auth/...".
  assert.match(api, /const isAuthPath = path\.startsWith\("\/auth\/"\)/);
  assert.doesNotMatch(api, /path\.startsWith\("\/api\/auth\/"\)/);
  assert.match(api, /if \(isAuthPath \|\| typeof status !== "number"/);
});

test("only one refresh can be in flight", () => {
  assert.match(api, /let refreshInFlight: Promise<string> \| null = null/);
  assert.match(api, /if \(refreshInFlight\) return refreshInFlight/);
  assert.match(api, /refreshInFlight = \(async \(\) => \{/);
  assert.match(api, /finally\(\(\) => \{ refreshInFlight = null; \}\)/);
});

test("backend issues one AuthToken row per session", () => {
  assert.match(models, /class AuthToken\(Base\)/);
  assert.match(models, /__tablename__ = "auth_tokens"/);
  assert.match(main, /def _new_auth_token\(db: Session, user: User, rotate: Optional\[AuthToken\] = None\)/);
  assert.match(main, /def _auth_token_from_token\(token: str, db: Session\)/);
  // refresh rotates only the presented token; logout deletes only its own row.
  assert.match(main, /token = _new_auth_token\(db, user, rotate=row\)/);
  assert.match(main, /db\.delete\(row\)/);
  // No endpoint writes the single per-user token any more.
  assert.doesNotMatch(main, /user\.token_hash = _token_hash/);
});

test("migration backfills existing tokens so nobody is logged out on deploy", () => {
  assert.match(migration, /INSERT INTO auth_tokens/);
  assert.match(migration, /NOT EXISTS \(SELECT 1 FROM auth_tokens/);
  assert.match(migration, /if "auth_tokens" not in insp\.get_table_names\(\)/);
});
