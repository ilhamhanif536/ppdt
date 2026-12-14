/**
 * Cek postingan kegiatan, pengumuman, dan kajian baru dari Instagram @darutthalibin
 * untuk disusun menjadi draf di src/_data/berita.json (tanpa dependensi eksternal, Node.js 18+).
 *
 * Penggunaan:
 *   APIFY_TOKEN=apify_api_xxx node scripts/cek-ig-berita.mjs
 *   node scripts/cek-ig-berita.mjs --file /tmp/ig-posts.json
 *   node scripts/cek-ig-berita.mjs --file path/to/export.json --dry-run
 */
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BERITA_FILE = path.join(ROOT, "src", "_data", "berita.json");
const PRESTASI_FILE = path.join(ROOT, "src", "_data", "prestasi.json");
const IG_PROFILE_URL = "https://www.instagram.com/darutthalibin/";
const RESULTS_LIMIT = Number(process.env.IG_LIMIT || 12);

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function normalizeUrl(url = "") {
  const m = String(url).match(/instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)/i);
  return m ? `https://www.instagram.com/p/${m[1]}/` : String(url).trim();
}

function shortcodeOf(url = "") {
  const m = String(url).match(/instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)/i);
  return m ? m[1] : "";
}

function shortcodeToDate(shortcode) {
  if (!shortcode) return new Date().toISOString().slice(0, 10);
  let mediaId = 0n;
  for (const ch of shortcode) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) return new Date().toISOString().slice(0, 10);
    mediaId = mediaId * 64n + BigInt(idx);
  }
  const tsMs = Number((mediaId >> 23n) + 1314220021721n);
  return new Date(tsMs).toISOString().slice(0, 10);
}

// Kriteria postingan prestasi santri — diselaraskan dengan cek-ig-prestasi.mjs
// agar postingan prestasi santri tidak masuk dobel ke halaman Berita.
const RE_PRESTASI =
  /(#santriberprestasi|\bprestasi\b|\bjuara\b|\bmedal|\bgold\b|\bsilver\b|\bbronze\b|\bbest\s+[a-z]+|\bduta\b|\btasmi|\bsanad\b|\blolos\s+pendanaan\b|\bpkm\b|\bpenghargaan\b|\bcompetition\b|\blomba\b|\bkejuaraan\b|\bolimpiade\b|\bmtq|\bterpilih\b)/i;

const RE_BUKAN_PRESTASI =
  /(hari santri|hari guru|maulid nabi|idul adha|idul fitri|bulan ramadhan|tahun baru islam|1 muharram|isra|rajab|nisfu sya|uas semester|uts semester|sidang skripsi|selamat wisuda|pendaftaran santri|koordinator santri putra|pahlawan nasional|gelar doktor|kelayakan naskah disertasi|dekan fakultas|asosiasi dosen)/i;

// Postingan ucapan individu (mis. sidang skripsi/skripsinya/sempro satu santri) tidak otomatis masuk Berita Utama
const RE_ABAIKAN_BERITA =
  /\b(?:sidang\s+skripsi\w*|seminar\s+proposal|sempro|yudisium|munaqosyah)\b/i;

function isPrestasiPost(caption = "") {
  const text = caption.trim();
  if (!text) return false;
  if (RE_BUKAN_PRESTASI.test(text)) return false;
  return RE_PRESTASI.test(text);
}

function shouldSkipBerita(caption = "") {
  return RE_ABAIKAN_BERITA.test(caption);
}

function cleanInstagramLines(caption = "") {
  const raw = String(caption || "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/Follow Us on[\s\S]*/i, "")
    .replace(/More info\s*:[\s\S]*/i, "")
    .replace(/(?:^|\s)#[A-Za-z0-9_]+/g, " ")
    .replace(/\*+/g, "");

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/\s+/g, " "))
    .filter((l) => {
      if (!l) return false;
      if (/^[_\-=—~.*•·\s]{2,}$/.test(l)) return false;
      if (/^[\u0600-\u06FF\s.,!؟،]+$/.test(l) && l.length < 70) return false; // salam/bismillah Arab singkat
      if (/^(assalamu['’`]?alaikum|wassalamu['’`]?alaikum)/i.test(l)) return false;
      if (/^keluarga besar pondok pesantren darut thalibin$/i.test(l)) return false;
      return true;
    });

  return lines;
}

function detectKategori(text = "") {
  if (
    /\b(pendaftaran|psb|ppdb|open\s+recruitment|pengumuman|pemberitahuan|jadwal\s+(?:masuk|libur|uts|uas)|informasi\s+resmi|penerimaan\s+santri)\b/i.test(
      text
    )
  ) {
    return "Pengumuman";
  }
  if (
    /\b(kajian|tafsir|hadits|fiqih|tajwid|nasihat|hikmah|keutamaan|kultum|ngaji|materi\s+kajian|khataman|tadabbur)\b/i.test(
      text
    )
  ) {
    return "Artikel & Kajian";
  }
  return "Berita Kegiatan";
}

function detectPenulis(kategori, text = "") {
  if (/pendaftaran|psb|ppdb/i.test(text)) return "Panitia Penerimaan Santri Baru";
  if (kategori === "Artikel & Kajian") return "Kajian Pondok Pesantren Darut Thalibin";
  return "Kominfo PP. Darut Thalibin";
}

function truncateClean(text = "", maxLen = 195) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const lastDot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (lastDot > maxLen * 0.55) return cut.slice(0, lastDot + 1).trim();
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim() + "…";
}

function buildJudul(lines, kategori, tahun) {
  const first = (lines[0] || "").replace(/^[📢✨🌙🕌🎓📖📌•\-—\s]+/, "").trim();
  let candidate = first;
  if (candidate.length > 92) {
    const firstSentence = candidate.split(/[.!?]\s+/)[0] || candidate;
    candidate = truncateClean(firstSentence, 90).replace(/…$/, "");
  }
  if (candidate.length < 15 && lines[1]) {
    candidate = truncateClean(`${candidate}: ${lines[1]}`, 90).replace(/…$/, "");
  }
  if (!candidate) {
    candidate = `${kategori} Pondok Pesantren Darut Thalibin (${tahun})`;
  }
  return candidate.replace(/[.,;:]+$/g, "").trim();
}

function toSlug(text, usedSlugs) {
  let base = String(text || "berita-pondok")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
  if (!base) base = "berita-pondok";
  let slug = base;
  let n = 2;
  while (usedSlugs.has(slug)) {
    slug = `${base}-${n++}`;
  }
  usedSlugs.add(slug);
  return slug;
}

function extractBeritaDraft(post, usedSlugs) {
  const url = normalizeUrl(post.url || "");
  const sc = shortcodeOf(url);
  const tanggal = post.timestamp ? String(post.timestamp).slice(0, 10) : shortcodeToDate(sc);
  const tahun = Number(tanggal.slice(0, 4)) || new Date().getFullYear();
  const rawCaption = String(post.caption || "").trim();

  const lines = cleanInstagramLines(rawCaption);
  const joined = lines.join(" ").trim();
  if (joined.length < 40) return null; // Abaikan postingan tanpa caption memadai

  const kategori = detectKategori(joined);
  const judul = buildJudul(lines, kategori, tahun);
  const slug = toSlug(judul, usedSlugs);
  const penulis = detectPenulis(kategori, joined);

  // Gabungkan baris menjadi maksimal 4 paragraf rapi
  const bodyLines = lines.length > 1 && lines[0].length < 75 ? lines.slice(1) : lines;
  const isi = [];
  let buf = "";
  for (const line of bodyLines) {
    if (!buf) {
      buf = line;
    } else if (buf.length + line.length < 280) {
      buf += " " + line;
    } else {
      isi.push(buf);
      buf = line;
    }
    if (isi.length >= 4) break;
  }
  if (buf && isi.length < 4) isi.push(buf);
  if (!isi.length) isi.push(joined);

  const ringkasan = truncateClean(isi[0] || joined, 200);

  const quoteMatch = joined.match(/[“"]([^"”]{30,210})[”"]/);
  const entry = {
    slug,
    judul,
    kategori,
    tanggal,
    unggulan: false,
    penulis,
    ringkasan,
    ...(quoteMatch ? { kutipan: quoteMatch[1].trim() } : {}),
    isi,
    sumberIg: url,
  };

  return { entry, rawCaption };
}

async function fetchPostsFromApify(token) {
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
  return items;
}

async function main() {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf("--file");
  const dryRun = args.includes("--dry-run");

  let posts = [];
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    const localPath = path.resolve(args[fileIdx + 1]);
    posts = JSON.parse(await readFile(localPath, "utf8"));
    console.log(`Membaca ${posts.length} postingan dari file lokal: ${localPath}`);
  } else {
    const token = process.env.APIFY_TOKEN;
    if (!token) {
      throw new Error("APIFY_TOKEN belum diatur di environment / GitHub Secrets.");
    }
    console.log(`Menarik ${RESULTS_LIMIT} postingan terbaru @darutthalibin via Apify...`);
    posts = await fetchPostsFromApify(token);
    console.log(`Berhasil menerima ${posts.length} postingan.`);
  }

  const existingBerita = existsSync(BERITA_FILE)
    ? JSON.parse(await readFile(BERITA_FILE, "utf8"))
    : [];
  const existingPrestasi = existsSync(PRESTASI_FILE)
    ? JSON.parse(await readFile(PRESTASI_FILE, "utf8"))
    : [];

  const existingUrls = new Set([
    ...existingBerita.map((b) => normalizeUrl(b.sumberIg)).filter(Boolean),
    ...existingPrestasi.map((p) => normalizeUrl(p.sumberIg)).filter(Boolean),
  ]);
  const usedSlugs = new Set(existingBerita.map((b) => b.slug).filter(Boolean));

  const seenNow = new Set();
  const newDrafts = [];

  for (const post of posts) {
    const url = normalizeUrl(post.url || "");
    if (!url || existingUrls.has(url) || seenNow.has(url)) continue;
    const rawCaption = post.caption || "";
    if (isPrestasiPost(rawCaption)) continue; // Prestasi ditangani cek-ig-prestasi.mjs
    if (shouldSkipBerita(rawCaption)) continue; // Ucapan sidang individu tidak otomatis jadi berita utama
    seenNow.add(url);
    const draft = extractBeritaDraft(post, usedSlugs);
    if (draft) newDrafts.push(draft);
  }

  if (!newDrafts.length) {
    console.log("Tidak ada postingan berita/pengumuman baru di Instagram.");
    return;
  }

  newDrafts.sort((a, b) => b.entry.tanggal.localeCompare(a.entry.tanggal));
  console.log(`Ditemukan ${newDrafts.length} draf berita baru:`);
  for (const d of newDrafts) {
    console.log(`  - [${d.entry.tanggal}] (${d.entry.kategori}) ${d.entry.judul} -> /berita/${d.entry.slug}/`);
  }

  const prBodyLines = [
    "## Draf Update Berita & Publikasi dari Instagram `@darutthalibin`",
    "",
    `Ditemukan **${newDrafts.length} postingan baru** (non-prestasi) yang belum tercatat di \`src/_data/berita.json\`.`,
    "",
    "### Checklist Verifikasi Pengelola (sebelum klik Merge):",
    "- [ ] Periksa **judul**, **kategori** (`Pengumuman` / `Berita Kegiatan` / `Artikel & Kajian`), dan **paragraf isi**.",
    "- [ ] Jika ada postingan yang tidak perlu tayang di web (misal ucapan singkat saja), hapus entri tersebut dari `src/_data/berita.json` atau tutup (Close) PR ini.",
    "- [ ] Jika ini pengumuman penting yang ingin disematkan di paling atas, ubah `\"unggulan\": true`.",
    "",
    "### Rincian Draf & Caption Asli",
    "",
  ];

  for (const [i, d] of newDrafts.entries()) {
    prBodyLines.push(`#### ${i + 1}. ${d.entry.judul} (${d.entry.tanggal})`);
    prBodyLines.push(`- **Kategori:** ${d.entry.kategori}`);
    prBodyLines.push(`- **Slug:** \`/berita/${d.entry.slug}/\``);
    prBodyLines.push(`- **Sumber IG:** ${d.entry.sumberIg}`);
    prBodyLines.push("");
    prBodyLines.push("<details><summary>Lihat caption asli Instagram</summary>");
    prBodyLines.push("");
    prBodyLines.push("```text");
    prBodyLines.push(d.rawCaption);
    prBodyLines.push("```");
    prBodyLines.push("</details>");
    prBodyLines.push("");
  }

  const prBodyPath = process.env.PR_BODY_FILE || "";
  if (prBodyPath) {
    await writeFile(prBodyPath, prBodyLines.join("\n"), "utf8");
  }

  if (dryRun) {
    console.log("(Mode --dry-run aktif: src/_data/berita.json tidak diubah.)");
    return;
  }

  // Sisipkan setelah entri pengumuman unggulan, atau urutkan tanggal terbaru di build.mjs
  const merged = [...newDrafts.map((d) => d.entry), ...existingBerita];
  await writeFile(BERITA_FILE, JSON.stringify(merged, null, 2) + "\n", "utf8");
  console.log(`Berhasil menambahkan ${newDrafts.length} draf ke src/_data/berita.json.`);
}

main().catch((err) => {
  console.error("Gagal menjalankan cek-ig-berita:", err.message);
  process.exit(1);
});
