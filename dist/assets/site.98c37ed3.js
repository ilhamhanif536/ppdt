// Interaksi website Darut Thalibin Telang
// Sticky header, menu mobile, dropdown navigasi, animasi reveal, tahun footer.

// ---------- Sticky header ----------
const header = document.querySelector("[data-header]");
if (header) {
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

// ---------- Menu mobile ----------
const toggle = document.querySelector("[data-menu-toggle]");
const nav = document.querySelector("[data-nav]");
const setMenu = (open) => {
  document.body.classList.toggle("nav-open", open);
  if (toggle) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Tutup menu navigasi" : "Buka menu navigasi");
  }
};
if (toggle && nav) {
  toggle.addEventListener("click", () =>
    setMenu(!document.body.classList.contains("nav-open"))
  );
  nav.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => setMenu(false))
  );
  document.addEventListener("click", (e) => {
    if (
      document.body.classList.contains("nav-open") &&
      !nav.contains(e.target) &&
      !toggle.contains(e.target)
    ) {
      setMenu(false);
    }
  });
}

// ---------- Dropdown navigasi (klik / sentuh) ----------
const subToggles = document.querySelectorAll(".sub-toggle");
subToggles.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const item = btn.closest(".nav-item");
    if (!item) return;
    const open = item.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  });
});
document.addEventListener("click", (e) => {
  document.querySelectorAll(".nav-item.open").forEach((item) => {
    if (!item.contains(e.target)) {
      item.classList.remove("open");
      const b = item.querySelector(".sub-toggle");
      if (b) b.setAttribute("aria-expanded", "false");
    }
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".nav-item.open").forEach((item) => {
    item.classList.remove("open");
    const b = item.querySelector(".sub-toggle");
    if (b) b.setAttribute("aria-expanded", "false");
  });
  if (document.body.classList.contains("nav-open")) {
    setMenu(false);
    if (toggle) toggle.focus();
  }
});

// ---------- Animasi reveal saat scroll ----------
const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && reveals.length) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("in"));
}

// ---------- Tahun berjalan di footer ----------
document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = new Date().getFullYear();
});


// ---------- Filter tahun pada halaman Prestasi ----------
const prestasiFilterWrap = document.querySelector("[data-prestasi-filters]");
if (prestasiFilterWrap) {
  const pills = prestasiFilterWrap.querySelectorAll("[data-prestasi-year]");
  const groups = document.querySelectorAll("[data-prestasi-group]");
  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const target = pill.getAttribute("data-prestasi-year");
      pills.forEach((b) => {
        const active = b === pill;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      groups.forEach((g) => {
        const show = target === "all" || g.getAttribute("data-prestasi-group") === target;
        g.classList.toggle("is-hidden", !show);
      });
    });
  });
}

// ---------- Filter & pencarian pada halaman Berita ----------
const beritaRoot = document.querySelector("[data-berita-root]");
if (beritaRoot) {
  const pills = beritaRoot.querySelectorAll("[data-berita-cat]");
  const search = beritaRoot.querySelector("[data-berita-search]");
  const cards = beritaRoot.querySelectorAll("[data-berita-card]");
  const emptyEl = beritaRoot.querySelector("[data-berita-empty]");
  let activeCat = "all";
  let query = "";

  const applyBeritaFilter = () => {
    let visible = 0;
    cards.forEach((card) => {
      const cat = card.getAttribute("data-cat") || "";
      const hay = (card.getAttribute("data-search") || "").toLowerCase();
      const show = (activeCat === "all" || cat === activeCat) && (!query || hay.includes(query));
      card.classList.toggle("is-hidden", !show);
      if (show) visible++;
    });
    if (emptyEl) emptyEl.classList.toggle("is-visible", visible === 0);
  };

  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeCat = pill.getAttribute("data-berita-cat") || "all";
      pills.forEach((b) => {
        const active = b === pill;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      applyBeritaFilter();
    });
  });

  if (search) {
    search.addEventListener("input", () => {
      query = search.value.trim().toLowerCase();
      applyBeritaFilter();
    });
  }
}
