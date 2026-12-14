/**
 * Menarik postingan terbaru Instagram @darutthalibin via Apify (1x tarikan bersama)
 * agar bisa dipakai oleh cek-ig-prestasi.mjs maupun cek-ig-berita.mjs tanpa memboroskan kuota.
 *
 * Penggunaan:
 *   APIFY_TOKEN=apify_api_xxx node scripts/fetch-ig-apify.mjs --out /tmp/ig-posts.json
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";

const IG_PROFILE_URL = "https://www.instagram.com/darutthalibin/";
const RESULTS_LIMIT = Number(process.env.IG_LIMIT || 12);

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outPath = outIdx !== -1 && args[outIdx + 1]
    ? path.resolve(args[outIdx + 1])
    : "/tmp/ig-posts.json";

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    throw new Error("APIFY_TOKEN belum diatur di environment / GitHub Secrets.");
  }

  console.log(`Menarik ${RESULTS_LIMIT} postingan terbaru @darutthalibin via Apify...`);
  const endpoint = `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      addParentData: false,
      directUrls: [IG_PROFILE_URL],
      resultsLimit: RESULTS_LIMIT,
      resultsType: "posts",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Apify API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const items = await res.json();
  if (!Array.isArray(items)) {
    throw new Error("Respons Apify tidak berupa array postingan.");
  }

  await writeFile(outPath, JSON.stringify(items, null, 2), "utf8");
  console.log(`Berhasil menyimpan ${items.length} postingan ke ${outPath}`);
}

main().catch((err) => {
  console.error("Gagal menarik data Instagram:", err.message);
  process.exit(1);
});
