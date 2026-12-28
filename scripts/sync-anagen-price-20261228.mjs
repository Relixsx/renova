// Idempotent, narrowly scoped release migration for the 2026-12-28 Anagen offer.
// Run at Render startup because the Free service has no pre-deploy command.
import { pathToFileURL } from "node:url";
import { ANAGEN } from "../app/lib/anagen-offer.mjs";
import { migrationMode, WRITER_LOCK_KEY } from "../app/lib/migration-mode.mjs";

const PREVIOUS_PRICE = 1120000;
const NEW_PRICE = 1050000;

export async function syncAnagenPrice(client) {
  if (ANAGEN.bundles[0].totalKobo !== NEW_PRICE) {
    return { status: "superseded" };
  }
  await client.query("BEGIN");
  try {
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [WRITER_LOCK_KEY]);
    const result = await client.query(
      "SELECT id, price_kobo FROM products WHERE slug = $1 AND sku = $2 FOR UPDATE",
      [ANAGEN.slug, ANAGEN.sku]
    );
    if (result.rows.length !== 1) throw new Error("Anagen catalogue product not found.");
    const row = result.rows[0];
    if (row.price_kobo !== PREVIOUS_PRICE && row.price_kobo !== NEW_PRICE) {
      // Preserve later owner price edits rather than silently overwriting them.
      await client.query("COMMIT");
      return { status: "preserved" };
    }
    if (row.price_kobo === NEW_PRICE) {
      await client.query("COMMIT");
      return { status: "current" };
    }
    const change = await client.query(
      `UPDATE products SET price_kobo = $1,
       description = replace(description, '₦11,200', '₦10,500'),
       chatbot_knowledge = replace(chatbot_knowledge, '₦11,200', '₦10,500'),
       chatbot_faq_json = replace(chatbot_faq_json, '₦11,200', '₦10,500'),
       updated_at = CURRENT_TIMESTAMP::text
       WHERE id = $2 AND slug = $3 AND sku = $4 AND price_kobo = $5`,
      [NEW_PRICE, row.id, ANAGEN.slug, ANAGEN.sku, PREVIOUS_PRICE]
    );
    if (change.rowCount !== 1) throw new Error("Anagen price update could not be verified.");
    await client.query("COMMIT");
    return { status: "updated" };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  // Never touch the catalogue when running a local test or during a restore.
  if (process.env.RENDER !== "true" && !process.env.RENDER_SERVICE_ID) return;
  if (ANAGEN.bundles[0].totalKobo !== NEW_PRICE) return;
  if (migrationMode() !== "off") {
    throw new Error("Renova maintenance is active; Anagen price migration skipped.");
  }
  const { Pool } = await import("pg");
  const { postgresConfig } = await import("../app/lib/postgres-config.mjs");
  const pool = new Pool(postgresConfig());
  try {
    const client = await pool.connect();
    try {
      const result = await syncAnagenPrice(client);
      console.log("Anagen release price migration:", result.status);
    } finally { client.release(); }
  } finally { await pool.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Anagen release price migration could not complete. No unrelated catalogue rows were changed.");
    process.exitCode = 1;
  });
}
