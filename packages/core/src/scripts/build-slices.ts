import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OFFICIAL_REGIONS, RELAY_PROVIDERS, SKUS, buildSummarySlice } from "../catalog.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../../../../apps/web/public/slices");

async function main() {
  await mkdir(outDir, { recursive: true });

  const summary = buildSummarySlice();
  await writeFile(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2), "utf8");
  await writeFile(path.join(outDir, "relays.json"), JSON.stringify({ generatedAt: summary.generatedAt, items: RELAY_PROVIDERS }, null, 2), "utf8");
  await writeFile(path.join(outDir, "regions.json"), JSON.stringify({ generatedAt: summary.generatedAt, items: OFFICIAL_REGIONS }, null, 2), "utf8");

  for (const sku of SKUS) {
    await writeFile(path.join(outDir, `sku-${sku.id}.json`), JSON.stringify(sku, null, 2), "utf8");
  }

  console.log(`Built ${SKUS.length + 3} static JSON slices into ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
