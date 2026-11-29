/**
 * Build script — Darut Thalibin Telang
 * Merakit halaman dari partials + data pusat, fingerprint aset, sitemap, robots.
 * Tanpa dependensi npm eksternal (Node.js 18+).
 */
import { cp, mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import siteData from "../src/_data/site-data.mjs";

const root = process.cwd();
const src = path.join(root, "src");
const out = path.join(root, "dist");

// Data prestasi & berita dipisah ke JSON tersendiri agar mudah diedit & disinkronkan
const prestasiFile = path.join(src, "_data", "prestasi.json");
const prestasiData = existsSync(prestasiFile)
  ? JSON.parse(await readFile(prestasiFile, "utf8"))
  : [];

const beritaFile = path.join(src, "_data", "berita.json");
const beritaData = existsSync(beritaFile)
  ? JSON.parse(await readFile(beritaFile, "utf8"))
  : [];

const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const formatTanggalId = (iso = "") => {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(iso || "");
  const bulan = BULAN_ID[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${bulan} ${m[1]}`;
};

const beritaSorted = () =>
  (beritaData || []).slice().sort((a, b) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")));

const beritaBadgeClass = (kategori = "") => {
  if (/pengumuman/i.test(kategori)) return "berita-badge berita-badge--gold";
  if (/artikel|kajian/i.test(kategori)) return "berita-badge berita-badge--deep";
  return "berita-badge";
};

const beritaVisualClass = (kategori = "") => {
  if (/pengumuman/i.test(kategori)) return "news-visual gold";
  if (/artikel|kajian/i.test(kategori)) return "news-visual deep";
  return "news-visual";
};

const beritaIconSvg = (kategori = "") => {
  if (/pengumuman/i.test(kategori)) {
    return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.3 21a2 2 0 0 0 3.4 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (/artikel|kajian/i.test(kategori)) {
    return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 5.5C6.5 4.4 9.4 5.1 12 7v14c-2.6-1.9-5.5-2.6-9-1.5v-14ZM21 5.5C17.5 4.4 14.6 5.1 12 7v14c2.6-1.9 5.5-2.6 9-1.5v-14Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M16 3v4M8 3v4M3 10h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
};


/* ---------------------------------- utils --------------------------------- */
const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const initialsOf = (nama = "") => {
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
};

const hash8 = (content) => crypto.createHash("md5").update(content).digest("hex").slice(0, 8);

/* ------------------------------ site URL ---------------------------------- */
const siteUrl = (process.env.SITE_URL || process.env.URL || process.env.DEPLOY_PRIME_URL || "").replace(/\/+$/, "");
if (!siteUrl) {
  console.warn("WARNING: SITE_URL belum diatur. Canonical memakai placeholder — wajib diisi di Netlify sebelum produksi.");
}
const SITE_URL = siteUrl || "https://darutthalibin.web.id";

/* ------------------------------ partials ---------------------------------- */
const partial = async (name) => readFile(path.join(src, "_includes", name), "utf8");
const [headTpl, headerTpl, footerTpl] = await Promise.all([
  partial("head.html"), partial("header.html"), partial("footer.html"),
]);

/* ------------------------------ renderers --------------------------------- */
function renderNav(currentPath) {
  return siteData.menuUtama
    .map((item) => {
      const children = item.children || [];
      if (!children.length) {
        const isCurrent =
          item.path === currentPath ||
          (item.matchPrefix === true &&
            item.path !== "/" &&
            currentPath.startsWith(item.path));
        return `<a class="nav-link" href="${item.path}"${isCurrent ? ' aria-current="page"' : ""}>${esc(item.label)}</a>`;
      }
      const isCurrentGroup =
        item.path === currentPath || children.some((c) => c.path === currentPath);
      const caret = `<svg class="caret" viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const childLinks = children
        .map((c) => {
          const cur = c.path === currentPath;
          return `<a href="${c.path}"${cur ? ' aria-current="page"' : ""}><strong>${esc(c.label)}</strong>${c.desc ? `<span>${esc(c.desc)}</span>` : ""}</a>`;
        })
        .join("");
      return `<div class="nav-item has-sub${isCurrentGroup ? " current" : ""}"><button class="nav-link sub-toggle" type="button" aria-expanded="false" aria-haspopup="true">${esc(item.label)}${caret}</button><div class="sub-menu">${childLinks}</div></div>`;
    })
    .join("");
}

function renderSocialLinks() {
  const s = siteData.sosial || {};
  const items = [
    ["instagram", s.instagram, "Instagram"],
    ["facebook", s.facebook, "Facebook"],
    ["youtube", s.youtube, "YouTube"],
    ["tiktok", s.tiktok, "TikTok"],
  ].filter(([, url]) => url);
  if (!items.length) return "";
  return items
    .map(
      ([, url, label]) =>
        `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="${label} resmi ${esc(siteData.namaPondok)}"><span>${label}</span></a>`
    )
    .join("");
}

function renderOrgSections() {
  const sections = (siteData.organisasi || []).filter((sec) => sec.anggota && sec.anggota.length);
  if (!sections.length) return "";
  return sections
    .map((sec) => {
      const cards = sec.anggota
        .map((a) => {
          const hasName = Boolean(a.nama && a.nama.trim());
          const initials = hasName ? initialsOf(a.nama) : "—";
          return `<article class="org-card${hasName ? "" : " org-card--pending"}">
            <div class="org-avatar" aria-hidden="true">${esc(initials)}</div>
            <h3>${esc(hasName ? a.nama : a.jabatan)}</h3>
            <p>${esc(hasName ? a.jabatan : "Akan diumumkan")}</p>
          </article>`;
        })
        .join("");
      return `<div class="org-section">
        <div class="org-head"><h2>${esc(sec.judul)}</h2><p>${esc(sec.keterangan || "")}</p></div>
        <div class="org-grid">${cards}</div>
      </div>`;
    })
    .join("");
}

function renderJadwal() {
  const list = siteData.jadwalKajian || [];
  if (!list.length) return "";
  // Kelompokkan berdasarkan "waktu" (mis. Ba'da Subuh / Ba'da Maghrib),
  // urutan mengikuti kemunculan pertama di data.
  const groups = [];
  const byWaktu = new Map();
  for (const j of list) {
    const key = j.waktu || "Jadwal Rutin";
    if (!byWaktu.has(key)) {
      const g = { waktu: key, rows: [] };
      byWaktu.set(key, g);
      groups.push(g);
    }
    byWaktu.get(key).rows.push(j);
  }
  const blocks = groups
    .map(
      (g) => `<div class="schedule-group">
        <h3 class="schedule-group-title">${esc(g.waktu)}</h3>
        <div class="schedule-table">
          ${g.rows
            .map((j) => {
              const alt = /alternatif/i.test(j.hari);
              return `<div class="schedule-row${alt ? " schedule-row--alt" : ""}">
                <span class="schedule-day">${esc(j.hari)}</span>
                <div class="schedule-main"><strong>${esc(j.materi)}</strong>${j.pemateri ? `<span>${esc(j.pemateri)}</span>` : ""}</div>
              </div>`;
            })
            .join("")}
        </div>
      </div>`
    )
    .join("");
  const note = siteData.jadwalCatatan
    ? `<p class="schedule-note">${esc(siteData.jadwalCatatan)}</p>`
    : "";
  return `<div class="schedule-groups">${blocks}</div>${note}`;
}

function renderKontakItems() {
  const k = siteData.kontak || {};
  const tel = k.telepon ? `tel:${String(k.telepon).replace(/[^+\d]/g, "")}` : "";
  const wa = k.whatsapp ? `https://wa.me/${String(k.whatsapp).replace(/\D/g, "")}` : "";
  const items = [];
  items.push(
    `<div class="contact-item"><div class="contact-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="10" r="2.5" stroke="currentColor" stroke-width="1.7"/></svg></div><div><h3>Alamat</h3><p>${esc(k.alamat || "Alamat resmi akan diperbarui.")}</p>${
      k.petaQuery ? `<p class="contact-link"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k.petaQuery)}" target="_blank" rel="noopener">Lihat di Google Maps</a></p>` : ""
    }</div></div>`
  );
  if (tel)
    items.push(
      `<div class="contact-item"><div class="contact-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></div><div><h3>Telepon</h3><p><a href="${esc(tel)}">${esc(k.telepon)}</a></p></div></div>`
    );
  if (wa)
    items.push(
      `<div class="contact-item"><div class="contact-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.8 9.2c.3 2.4 3.6 5.7 6 6l1.3-1.3c.3-.3.2-.8-.1-1l-1.7-.9-.9.9c-1-.4-2-1.4-2.4-2.4l.9-.9-.9-1.7c-.2-.3-.7-.4-1-.1L8.8 9.2Z" fill="currentColor"/></svg></div><div><h3>WhatsApp</h3><p><a href="${esc(wa)}" target="_blank" rel="noopener">${esc(k.whatsapp)}</a></p></div></div>`
    );
  if (k.email)
    items.push(
      `<div class="contact-item"><div class="contact-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="m4 7 8 6 8-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div><h3>Email</h3><p><a href="mailto:${esc(k.email)}">${esc(k.email)}</a></p></div></div>`
    );
  items.push(
    `<div class="contact-item"><div class="contact-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></div><div><h3>Jam Layanan</h3><p>${esc(k.jamLayanan || "Akan diumumkan.")}</p></div></div>`
  );
  return `<div class="contact-list">${items.join("")}</div>`;
}

function renderMap() {
  const q = siteData.kontak?.petaQuery;
  if (!q) return "";
  return `<div class="map-wrap">
    <iframe title="Peta lokasi ${esc(siteData.namaPondok)}" src="https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe>
    <p class="small map-note">Titik pada peta menunjukkan area pondok; koordinat pasti akan diperbarui setelah diverifikasi.</p>
  </div>`;
}

function renderWaFloat() {
  const wa = String(siteData.kontak?.whatsapp || "").replace(/\D/g, "");
  if (!wa) return "";
  const text = encodeURIComponent("Assalamu'alaikum, saya ingin bertanya tentang Pondok Pesantren Darut Thalibin Telang.");
  return `<a class="wa-float" href="https://wa.me/${wa}?text=${text}" target="_blank" rel="noopener" aria-label="Hubungi kami melalui WhatsApp">
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.8 9.2c.3 2.4 3.6 5.7 6 6l1.3-1.3c.3-.3.2-.8-.1-1l-1.7-.9-.9.9c-1-.4-2-1.4-2.4-2.4l.9-.9-.9-1.7c-.2-.3-.7-.4-1-.1L8.8 9.2Z" fill="currentColor"/></svg>
  </a>`;
}

function renderGa4() {
  const id = (siteData.ga4Id || "").trim();
  if (!id) return "";
  return `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(id)}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${esc(id)}');</script>`;
}

function renderJsonld() {
  const k = siteData.kontak || {};
  const sameAs = Object.values(siteData.sosial || {}).filter(Boolean);
  const org = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: siteData.namaPanjang,
    alternateName: siteData.namaPondok,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/images/logo-pondok.png`,
    image: `${SITE_URL}/images/og-image.png`,
    description: siteData.deskripsi,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Jln. Masjid Telang Indah, RT.02/RW.03, Desa Telang",
      addressLocality: "Kamal",
      addressRegion: "Jawa Timur",
      addressCountry: "ID",
    },
    identifier: `NSP ${siteData.nsp}`,
  };
  if (sameAs.length) org.sameAs = sameAs;
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteData.namaPanjang,
    url: `${SITE_URL}/`,
    inLanguage: "id-ID",
  };
  return JSON.stringify([org, website]).replace(/</g, "\\u003c");
}

/* --------------------------- page collection ------------------------------ */
async function collectPages(dir, prefix = "") {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith("_") || entry.name === "assets") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await collectPages(full, `${prefix}/${entry.name}`)));
    } else if (entry.isFile() && entry.name === "index.html") {
      let route = prefix ? `${prefix}/` : "/";
      if (route === "/404/") route = "/404"; // halaman 404 keluaran tunggal
      found.push({ file: full, route });
    }
  }
  return found;
}

function parseMeta(html, file) {
  const m = html.match(/^\s*<!--\s*(\{[\s\S]*?\})\s*-->/);
  if (!m) throw new Error(`Meta JSON tidak ditemukan di awal file: ${file}`);
  try {
    return JSON.parse(m[1]);
  } catch (e) {
    throw new Error(`Meta JSON tidak valid di ${file}: ${e.message}`);
  }
}


function renderPrestasi() {
  const list = (prestasiData || []).slice().sort((a, b) => {
    const da = String(a.tanggal || a.tahun || "");
    const db = String(b.tanggal || b.tahun || "");
    return db.localeCompare(da);
  });
  if (!list.length) {
    return `<div class="empty-state"><strong>Arsip prestasi sedang dalam penyiapan.</strong><br>Daftar pencapaian santri akan diterbitkan secara resmi melalui halaman ini setelah data dan dokumentasi selesai dikumpulkan.</div>`;
  }

  const years = [...new Set(list.map((p) => String(p.tahun)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
  const totalInt = list.filter((p) => /internasional/i.test(p.tingkat || "")).length;
  const totalNas = list.filter((p) => /^nasional$/i.test((p.tingkat || "").trim())).length;
  const totalSantri = new Set(
    list.map((p) => (p.nama || "").split("(")[0].replace(/^Gus\s+/i, "").trim().toLowerCase())
  ).size;

  const statsHtml = `<div class="prestasi-stats">
    <div class="prestasi-stat"><strong>${list.length}</strong><span>Total Capaian</span></div>
    <div class="prestasi-stat prestasi-stat--gold"><strong>${totalInt}</strong><span>Internasional</span></div>
    <div class="prestasi-stat"><strong>${totalNas}</strong><span>Nasional</span></div>
    <div class="prestasi-stat"><strong>${totalSantri}</strong><span>Santri Berprestasi</span></div>
  </div>`;

  const filterButtons = [
    `<button type="button" class="prestasi-pill is-active" data-prestasi-year="all" aria-pressed="true">Semua (${list.length})</button>`,
    ...years.map((y) => {
      const c = list.filter((p) => String(p.tahun) === y).length;
      return `<button type="button" class="prestasi-pill" data-prestasi-year="${esc(y)}" aria-pressed="false">${esc(y)} (${c})</button>`;
    }),
  ].join("");

  const filterBar = `<div class="prestasi-filters" role="group" aria-label="Filter prestasi berdasarkan tahun" data-prestasi-filters>${filterButtons}</div>`;

  const badgeClass = (tingkat = "") => {
    if (/internasional/i.test(tingkat)) return "prestasi-badge prestasi-badge--gold";
    if (/nasional/i.test(tingkat)) return "prestasi-badge prestasi-badge--green";
    return "prestasi-badge";
  };

  const groupsHtml = years
    .map((y) => {
      const items = list.filter((p) => String(p.tahun) === y);
      const cards = items
        .map((p) => {
          const igLink = p.sumberIg
            ? `<a class="prestasi-link" href="${esc(p.sumberIg)}" target="_blank" rel="noopener">Dokumentasi Instagram <span aria-hidden="true">↗</span></a>`
            : "";
          return `<article class="prestasi-card" data-year-item="${esc(y)}">
            <div class="prestasi-meta">
              <span class="${badgeClass(p.tingkat)}">${esc(p.tingkat || "Prestasi")}</span>
              ${p.kategori ? `<span class="prestasi-cat">${esc(p.kategori)}</span>` : ""}
            </div>
            <h3 class="prestasi-title">${esc(p.capaian)}</h3>
            <p class="prestasi-name">${esc(p.nama)}</p>
            <p class="prestasi-event">${esc(p.kompetisi)}</p>
            <div class="prestasi-foot">
              <span class="prestasi-year">${esc(p.tahun)}</span>
              ${igLink}
            </div>
          </article>`;
        })
        .join("");
      return `<div class="prestasi-group" data-prestasi-group="${esc(y)}">
        <div class="org-head"><h2>Tahun ${esc(y)}</h2><p>${items.length} capaian santri terdokumentasi pada tahun ${esc(y)}.</p></div>
        <div class="prestasi-grid">${cards}</div>
      </div>`;
    })
    .join("");

  return `${statsHtml}${filterBar}<div class="prestasi-groups">${groupsHtml}</div>`;
}

function renderBeritaList() {
  const list = beritaSorted();
  if (!list.length) {
    return `<div class="empty-state"><strong>Arsip berita sedang dalam penyiapan.</strong><br>Artikel pertama akan diterbitkan melalui halaman ini.</div>`;
  }

  const featured = list.find((b) => b.unggulan) || list[0];
  const featuredContacts = Array.isArray(featured.kontakPendaftaran) && featured.kontakPendaftaran.length
    ? `<div class="berita-featured-contacts">${featured.kontakPendaftaran
        .map((c) => `<a href="https://wa.me/${esc(c.wa)}" target="_blank" rel="noopener">${esc(c.label.replace(/^Informasi Pendaftaran\s*/i, ""))}: ${esc(c.nilai)} ↗</a>`)
        .join("")}</div>`
    : "";

  const featuredHtml = `<article class="berita-featured">
    <div>
      <div class="berita-featured-meta">
        <span class="berita-pin">★ ${esc(featured.kategori || "Pengumuman")} Utama</span>
        <span class="berita-featured-date">${esc(formatTanggalId(featured.tanggal))}</span>
      </div>
      <h2><a href="/berita/${esc(featured.slug)}/" style="color:inherit">${esc(featured.judul)}</a></h2>
      <p>${esc(featured.ringkasan)}</p>
    </div>
    <div class="berita-featured-actions">
      <a class="button on-dark" href="/berita/${esc(featured.slug)}/">Baca Selengkapnya <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
      ${featuredContacts}
    </div>
  </article>`;

  const orderedCats = ["Pengumuman", "Berita Kegiatan", "Artikel & Kajian"];
  const presentCats = [
    ...orderedCats.filter((c) => list.some((b) => b.kategori === c)),
    ...[...new Set(list.map((b) => b.kategori).filter((c) => c && !orderedCats.includes(c)))],
  ];

  const pillsHtml = [
    `<button type="button" class="berita-pill is-active" data-berita-cat="all" aria-pressed="true">Semua (${list.length})</button>`,
    ...presentCats.map((cat) => {
      const count = list.filter((b) => b.kategori === cat).length;
      return `<button type="button" class="berita-pill" data-berita-cat="${esc(cat)}" aria-pressed="false">${esc(cat)} (${count})</button>`;
    }),
  ].join("");

  const toolbarHtml = `<div class="berita-toolbar">
    <div class="berita-pills" role="group" aria-label="Filter kategori berita">${pillsHtml}</div>
    <div class="berita-search">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input type="search" placeholder="Cari berita atau pengumuman..." aria-label="Cari berita atau pengumuman" data-berita-search>
    </div>
  </div>`;

  const cardsHtml = list
    .map((b) => {
      const searchText = `${b.judul} ${b.kategori} ${b.ringkasan} ${b.penulis || ""} ${b.narasumber || ""} ${(b.isi || []).join(" ")}`;
      const igBadge = b.sumberIg
        ? `<a class="prestasi-link" href="${esc(b.sumberIg)}" target="_blank" rel="noopener" aria-label="Dokumentasi Instagram ${esc(b.judul)}">Instagram ↗</a>`
        : "";
      return `<article class="berita-card" data-berita-card data-cat="${esc(b.kategori)}" data-search="${esc(searchText)}">
        <div class="berita-meta">
          <span class="${beritaBadgeClass(b.kategori)}">${esc(b.kategori)}</span>
          <span class="berita-date">${esc(formatTanggalId(b.tanggal))}</span>
        </div>
        <h3><a href="/berita/${esc(b.slug)}/">${esc(b.judul)}</a></h3>
        <p>${esc(b.ringkasan)}</p>
        <div class="berita-card-foot">
          <a class="text-link" href="/berita/${esc(b.slug)}/">Baca artikel <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
          ${igBadge}
        </div>
      </article>`;
    })
    .join("");

  return `<div data-berita-root>
    ${featuredHtml}
    ${toolbarHtml}
    <div class="berita-grid">${cardsHtml}</div>
    <div class="empty-state berita-empty" data-berita-empty><strong>Publikasi tidak ditemukan.</strong><br>Coba kata kunci lain atau pilih kategori "Semua".</div>
  </div>`;
}

function renderBeritaTerbaru() {
  const list = beritaSorted();
  if (!list.length) return "";
  const featured = list.find((b) => b.unggulan);
  const picks = [];
  if (featured) picks.push(featured);
  for (const b of list) {
    if (picks.length >= 3) break;
    if (!picks.some((p) => p.slug === b.slug)) picks.push(b);
  }
  const delays = ["", " d1", " d2"];
  const cards = picks
    .map(
      (b, idx) => `<a class="news-card reveal${delays[idx] || ""}" href="/berita/${esc(b.slug)}/">
        <div class="${beritaVisualClass(b.kategori)}">${beritaIconSvg(b.kategori)}</div>
        <div class="news-body">
          <span class="news-meta">${esc(b.kategori)} · ${esc(formatTanggalId(b.tanggal))}</span>
          <h3>${esc(b.judul)}</h3>
          <p>${esc(b.ringkasan)}</p>
          <span class="text-link">Baca selengkapnya <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        </div>
      </a>`
    )
    .join("");
  return `<div class="news-grid">${cards}</div>`;
}

function renderBeritaArticleBody(item, allList) {
  const paragraphs = (item.isi || []).map((p) => `<p>${esc(p)}</p>`).join("\n  ");
  const quoteHtml = item.kutipan ? `<blockquote class="article-quote">“${esc(item.kutipan)}”</blockquote>` : "";
  const poinHtml =
    Array.isArray(item.poin) && item.poin.length
      ? `${item.poinJudul ? `<h2>${esc(item.poinJudul)}</h2>` : ""}<ul>${item.poin.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ul>`
      : "";
  const kontakHtml =
    Array.isArray(item.kontakPendaftaran) && item.kontakPendaftaran.length
      ? `<h2>Informasi &amp; Narahubung</h2><div class="article-contacts">${item.kontakPendaftaran
          .map(
            (c) => `<div class="article-contact-card">
              <span>${esc(c.label)}</span>
              <strong>${esc(c.nilai)}</strong>
              <a href="https://wa.me/${esc(c.wa)}?text=${encodeURIComponent("Assalamu'alaikum, saya ingin menanyakan informasi pendaftaran santri baru Pondok Pesantren Darut Thalibin Telang.")}" target="_blank" rel="noopener">Hubungi via WhatsApp ↗</a>
            </div>`
          )
          .join("")}</div>`
      : "";

  const extraLinks = [];
  if (Array.isArray(item.tautanTerkait)) {
    for (const l of item.tautanTerkait) {
      const attrs = l.eksternal ? ' target="_blank" rel="noopener"' : "";
      extraLinks.push(`<a class="button" href="${esc(l.url)}"${attrs}>${esc(l.label)}</a>`);
    }
  }
  if (item.sumberIg) {
    extraLinks.push(`<a class="button secondary" href="${esc(item.sumberIg)}" target="_blank" rel="noopener">Lihat Dokumentasi Instagram ↗</a>`);
  }
  extraLinks.push(`<a class="button secondary" href="/berita/">← Semua Berita</a>`);

  const related = allList.filter((x) => x.slug !== item.slug).slice(0, 5);
  const relatedHtml = related
    .map(
      (r) => `<li><a href="/berita/${esc(r.slug)}/">${esc(r.judul)}</a><span>${esc(r.kategori)} · ${esc(formatTanggalId(r.tanggal))}</span></li>`
    )
    .join("");

  return `<section class="page-hero"><div class="container">
  <div class="breadcrumb"><a href="/">Beranda</a> / <a href="/berita/">Berita &amp; Publikasi</a> / ${esc(item.kategori)}</div>
  <span class="eyebrow">${esc(item.kategori)}</span>
  <h1>${esc(item.judul)}</h1>
  <div class="article-meta-bar">
    <span>Dipublikasikan ${esc(formatTanggalId(item.tanggal))}</span>
    ${item.penulis ? `<span>· ${esc(item.penulis)}</span>` : ""}
    ${item.narasumber ? `<span>· Narasumber: ${esc(item.narasumber)}</span>` : ""}
  </div>
</div></section>
<section class="section"><div class="container content-grid"><article class="prose">
  ${quoteHtml}
  ${paragraphs}
  ${poinHtml}
  ${kontakHtml}
  <div class="article-actions">${extraLinks.join("")}</div>
</article><aside>
  <div class="side-card">
    <h3>Publikasi Lainnya</h3>
    <ul class="related-list">${relatedHtml}</ul>
  </div>
  <div class="side-card">
    <h3>Kanal Resmi Pondok</h3>
    <p>Untuk pertanyaan lebih lanjut seputar pengumuman atau kegiatan pondok, hubungi pengurus melalui halaman kontak.</p>
    <p><a href="/kontak/">Kontak &amp; Lokasi →</a></p>
  </div>
</aside></div></section>`;
}

const RENDERERS = {
  PRESTASI: renderPrestasi,
  BERITA: renderBeritaList,
  BERITA_TERBARU: renderBeritaTerbaru,
  ORGANISASI: renderOrgSections,
  JADWAL: renderJadwal,
  KONTAK_ITEMS: renderKontakItems,
  MAP: renderMap,
  SOCIAL_LINKS: renderSocialLinks,
};

/* --------------------------------- build ---------------------------------- */
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(src, "assets"), path.join(out, "assets"), { recursive: true });
// public/images/* → dist/images/*  dan  public/favicon.svg → dist/favicon.svg
if (existsSync(path.join(root, "public", "images"))) {
  await cp(path.join(root, "public", "images"), path.join(out, "images"), { recursive: true });
}
if (existsSync(path.join(root, "public", "favicon.svg"))) {
  await cp(path.join(root, "public", "favicon.svg"), path.join(out, "favicon.svg"));
}
// public/data/* → dist/data/* (kumpulan data teks Majmu', mis. tahlil & dzikir)
if (existsSync(path.join(root, "public", "data"))) {
  await cp(path.join(root, "public", "data"), path.join(out, "data"), { recursive: true });
}
// Cloudflare Pages: copy _headers
if (existsSync(path.join(root, "public", "_headers"))) {
  await cp(path.join(root, "public", "_headers"), path.join(out, "_headers"));
}

// fingerprint CSS & JS
const css = await readFile(path.join(out, "assets", "site.css"), "utf8");
const js = await readFile(path.join(out, "assets", "site.js"), "utf8");
const cssHash = hash8(css);
const jsHash = hash8(js);
const CSS_FILE = `/assets/site.${cssHash}.css`;
const JS_FILE = `/assets/site.${jsHash}.js`;
await writeFile(path.join(out, "assets", `site.${cssHash}.css`), css, "utf8");
await writeFile(path.join(out, "assets", `site.${jsHash}.js`), js, "utf8");
await rm(path.join(out, "assets", "site.css"));
await rm(path.join(out, "assets", "site.js"));

// Fingerprint aset khusus Majmu' (nama file tetap di sumber, di-hash saat build)
const majmuAssets = {};
for (const nama of ["majmu.css", "majmu.js"]) {
  const asal = path.join(out, "assets", nama);
  if (!existsSync(asal)) continue;
  const isi = await readFile(asal, "utf8");
  const tujuan = `/assets/majmu.${hash8(isi)}.${nama.split(".").pop()}`;
  await writeFile(path.join(out, "assets", path.basename(tujuan)), isi, "utf8");
  await rm(asal);
  majmuAssets[nama] = tujuan;
}

const pages = await collectPages(src);
if (!pages.some((p) => p.route === "/")) throw new Error("Halaman beranda (src/index.html) tidak ditemukan.");
if (!pages.some((p) => p.route === "/404")) console.warn("Peringatan: halaman 404 (src/404/index.html) tidak ditemukan.");

// Tambahkan halaman detail statis untuk setiap artikel di src/_data/berita.json
const allBerita = beritaSorted();
for (const item of allBerita) {
  pages.push({
    route: `/berita/${item.slug}/`,
    virtualMeta: {
      title: `${item.judul} — ${siteData.namaPondok}`,
      description: item.ringkasan || siteData.deskripsi,
    },
    virtualBody: renderBeritaArticleBody(item, allBerita),
    articleItem: item,
  });
}

for (const page of pages) {
  const meta = page.virtualMeta || parseMeta(await readFile(page.file, "utf8"), path.relative(src, page.file));
  const body = page.virtualBody ?? (await readFile(page.file, "utf8")).replace(/^\s*<!--\s*\{[\s\S]*?\}\s*-->/, "").trim();

  let content = body;
  for (const [token, fn] of Object.entries(RENDERERS)) {
    content = content.replaceAll(`{{${token}}}`, fn());
  }

  const nav = renderNav(page.route);
  const waFloat = renderWaFloat();
  const ga4 = renderGa4();
  let jsonld = renderJsonld();
  if (page.articleItem) {
    const baseLd = JSON.parse(jsonld);
    baseLd.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: page.articleItem.judul,
      description: page.articleItem.ringkasan,
      datePublished: page.articleItem.tanggal,
      author: { "@type": "Organization", name: page.articleItem.penulis || siteData.namaPanjang },
      publisher: { "@type": "Organization", name: siteData.namaPanjang, logo: { "@type": "ImageObject", url: `${SITE_URL}/images/logo-pondok.png` } },
      mainEntityOfPage: `${SITE_URL}${page.route}`,
    });
    jsonld = JSON.stringify(baseLd).replace(/</g, "\\u003c");
  }

  const socialLinks = renderSocialLinks();
  const alamatFooter = siteData.kontak?.alamat ? esc(siteData.kontak.alamat) : esc(siteData.lokasiSingkat);
  const petaQueryEnc = encodeURIComponent(siteData.kontak?.petaQuery || siteData.namaPanjang);

  const html = `<!doctype html>
<html lang="id">
<head>
${headTpl}
</head>
<body>
${headerTpl}
<main id="main">
${content}
</main>
${footerTpl}`;

  let final = html
    .replaceAll("{{PAGE_TITLE}}", esc(meta.title))
    .replaceAll("{{PAGE_DESCRIPTION}}", esc(meta.description))
    .replaceAll("{{PAGE_PATH}}", esc(page.route))
    .replaceAll("{{SITE_URL}}", SITE_URL)
    .replaceAll("{{SITE_NAME}}", esc(siteData.namaPondok))
    .replaceAll("{{SITE_NAME_LONG}}", esc(siteData.namaPanjang))
    .replaceAll("{{SITE_LOKASI}}", esc(siteData.lokasiSingkat))
    .replaceAll("{{SK_BADAN}}", esc(siteData.skBadanHukum))
    .replaceAll("{{NSP}}", esc(siteData.nsp))
    .replaceAll("{{ALAMAT_FOOTER}}", alamatFooter)
    .replaceAll("{{PETA_QUERY_ENC}}", petaQueryEnc)
    .replaceAll("{{SOCIAL_LINKS}}", socialLinks)
    .replaceAll("{{WA_FLOAT}}", waFloat)
    .replaceAll("{{GA4}}", ga4)
    .replaceAll("{{JSONLD}}", jsonld)
    .replaceAll("{{NAV_ITEMS}}", nav)
    .replaceAll("{{CSS_FILE}}", CSS_FILE)
    .replaceAll("{{JS_FILE}}", JS_FILE);

  // Tautan aset Majmu' di halaman diganti ke nama ber-fingerprint
  if (majmuAssets["majmu.css"]) {
    final = final.replace(/\/assets\/majmu\.css(?:\?v=[^"]*)?/g, majmuAssets["majmu.css"]);
  }
  if (majmuAssets["majmu.js"]) {
    final = final.replace(/\/assets\/majmu\.js(?:\?v=[^"]*)?/g, majmuAssets["majmu.js"]);
  }

  // route → path keluaran
  let destRel;
  if (page.route === "/") destRel = "index.html";
  else if (page.route === "/404") destRel = "404.html";
  else destRel = `${page.route.slice(1)}/index.html`;

  const dest = path.join(out, destRel);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, final, "utf8");
}

/* ------------------------------ sitemap & robots --------------------------- */
const sitemapRoutes = pages.filter((p) => p.route !== "/404").map((p) => p.route);
const today = new Date().toISOString().slice(0, 10);
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapRoutes
    .map((r) => `  <url><loc>${SITE_URL}${r === "/" ? "/" : r}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${r === "/" ? "1.0" : "0.7"}</priority></url>`)
    .join("\n") +
  `\n</urlset>\n`;
await writeFile(path.join(out, "sitemap.xml"), xml, "utf8");
await writeFile(
  path.join(out, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  "utf8"
);

console.log(`Build OK → dist/ (${pages.length} halaman) · CSS ${CSS_FILE} · JS ${JS_FILE}`);
if (!siteUrl) console.warn("Pengingat: set environment variable SITE_URL di Netlify.");
