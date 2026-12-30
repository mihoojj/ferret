import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MerchantRegistrySchema, RelayRegistrySchema } from "@ferret/core";
import { validateOpenFeedPayload } from "../adapters/openfeed.js";
import { assertSafePublicUrl } from "../security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");
const externalDataDir = process.env.FERRET_DATA_DIR?.trim()
  ? path.resolve(process.env.FERRET_DATA_DIR.trim())
  : null;
const registryDir = externalDataDir
  ? path.join(externalDataDir, "registry")
  : path.join(repoRoot, "registry");

async function main() {
  let hasErrors = false;

  // 1. Validate registry/merchants.json
  const merchantsPath = path.join(registryDir, "merchants.json");
  const merchantsJson = JSON.parse(await readFile(merchantsPath, "utf8")) as unknown;
  const merchantsParsed = MerchantRegistrySchema.safeParse(merchantsJson);
  if (!merchantsParsed.success) {
    console.error("[FAIL] registry/merchants.json:", merchantsParsed.error.issues);
    hasErrors = true;
  } else {
    for (const m of merchantsParsed.data.merchants) {
      try {
        assertSafePublicUrl(m.siteUrl);
        assertSafePublicUrl(m.feedUrl);
      } catch (err) {
        console.error(`[FAIL] merchant ${m.id} URL invalid:`, err);
        hasErrors = true;
      }
    }
    console.log(`[OK] registry/merchants.json (${merchantsParsed.data.merchants.length} entries)`);
  }

  // 2. Validate registry/relays.json
  const relaysPath = path.join(registryDir, "relays.json");
  const relaysJson = JSON.parse(await readFile(relaysPath, "utf8")) as unknown;
  const relaysParsed = RelayRegistrySchema.safeParse(relaysJson);
  if (!relaysParsed.success) {
    console.error("[FAIL] registry/relays.json:", relaysParsed.error.issues);
    hasErrors = true;
  } else {
    for (const r of relaysParsed.data.relays) {
      try {
        assertSafePublicUrl(r.siteUrl);
        assertSafePublicUrl(r.probeUrl);
        if (r.pricingUrl) assertSafePublicUrl(r.pricingUrl);
      } catch (err) {
        console.error(`[FAIL] relay ${r.id} URL invalid:`, err);
        hasErrors = true;
      }
    }
    console.log(`[OK] registry/relays.json (${relaysParsed.data.relays.length} entries)`);
  }

  // 3. Validate all OpenFeed JSON examples in registry/examples/
  const examplesDir = path.join(repoRoot, "registry/examples");
  const files = await readdir(examplesDir);
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const raw = JSON.parse(await readFile(path.join(examplesDir, file), "utf8")) as unknown;
    const report = validateOpenFeedPayload(raw);
    if (!report.ok) {
      console.error(`[FAIL] registry/examples/${file}:`, report.errors);
      hasErrors = true;
    } else {
      console.log(
        `[OK] registry/examples/${file} (${report.items.length} items, ${report.warnings.length} warnings)`,
      );
    }
  }

  if (hasErrors) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[validate-registry] Fatal:", err);
  process.exit(1);
});
