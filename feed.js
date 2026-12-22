/* Love Wins Era hub — live magazine and shop cards.
   Adapted from embeds/feed.js in the lovewinsera repository. The published blog index and
   storefront HTML are read through same-origin Netlify proxy rewrites (/source/*), parsed with
   DOMParser (source scripts are never executed) and every article/product URL and image is
   resolved against https://lovewinsera.com — never against this preview origin. */
(() => {
  "use strict";
  const SOURCES = {
    blog: { path: "/source/blog/", base: "https://lovewinsera.com/blog/" },
    shop: { path: "/source/storefront/", base: "https://lovewinsera.com/storefront/" },
  };
  const IMG = (name, w) => `/img-static/${name.replace(/\.png$/i, "")}-${w}.webp`;
  const MAG_FRAMES = ["4d5319bd50c297bba90f7231fd748692.png", "65c1d0d88ac8b01b455a8839c75d8aa4.png", "991648bcd00abdcfeff1ec18b08bf658.png"];
  const MAG_RULE = "39c372d5e85386b82ceaaa66b691d5cf.png";
  const SHOP_FRAME = "d689a97cce430aafdb80410879b5da58.png";
  const SHOP_PLATE = "503015c26a31a63c687225689f39e21b.png";

  const url = (value, base) => { try { if (!value) return null; const u = new URL(value, base); return ["http:", "https:"].includes(u.protocol) ? u.href : null; } catch { return null; } };
  const node = (tag, cls, txt) => { const el = document.createElement(tag); if (cls) el.className = cls; if (txt) el.textContent = txt; return el; };
  const image = (src, alt, cls) => { const i = node("img", cls); i.src = src; i.alt = alt || ""; i.loading = "lazy"; i.decoding = "async"; return i; };
  const external = (a, href) => { a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };

  const getDoc = async (kind) => {
    const src = SOURCES[kind];
    const r = await fetch(src.path, { cache: "no-cache", headers: { accept: "text/html" } });
    if (!r.ok) throw Error("Source unavailable");
    const text = await r.text();
    return { doc: new DOMParser().parseFromString(text, "text/html"), base: src.base };
  };

  // ---- Blog: first three cards of the published magazine index, in index order ----
  const blogCards = ({ doc, base }) => [...doc.querySelectorAll("#index .grid article.card")].map((el) => {
    const a = el.querySelector("a[href]"), img = el.querySelector("img"), title = el.querySelector("h2")?.textContent.trim();
    return { title, href: url(a?.getAttribute("href"), base), image: img ? url(img.getAttribute("src"), base) : null, alt: img?.alt, date: el.querySelector("time")?.textContent.trim() };
  }).filter((x) => x.title && x.href);

  // ---- Shop: featured available offers (sold / unapproved excluded) and all departments ----
  const SVG_TAGS = new Set(["svg", "g", "circle", "ellipse", "path", "rect", "line", "polyline", "polygon"]);
  const SVG_ATTRS = new Set(["viewBox", "width", "height", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "cx", "cy", "r", "rx", "ry", "d", "x", "y", "x1", "y1", "x2", "y2", "points"]);
  const cloneSvg = (src) => {
    if (!src || !SVG_TAGS.has(src.tagName.toLowerCase())) return null;
    const el = document.createElementNS("http://www.w3.org/2000/svg", src.tagName.toLowerCase());
    for (const at of src.attributes) if (SVG_ATTRS.has(at.name) && !/url\(|javascript:/i.test(at.value)) el.setAttribute(at.name, at.value);
    for (const c of src.children) { const k = cloneSvg(c); if (k) el.append(k); }
    return el;
  };

  const shopData = ({ doc, base }) => {
    const offers = [...doc.querySelectorAll("#merch article.card,#moves article.feature,#digital article.feature")].map((el) => {
      const img = el.querySelector("img"), a = el.querySelector("a[href]"), title = el.querySelector("h3")?.textContent.trim();
      const department = el.closest(".department-view")?.id;
      return { title, image: img ? url(img.getAttribute("src"), base) : null, alt: img?.alt, href: a && department ? url("#" + department, base) : null, description: [...el.querySelectorAll("p")].map((p) => p.textContent.trim()).join(" · "), published: el.getAttribute("data-published") || "", cta: "Explore offer →" };
    });
    // Jewelry is a static JSON array in the existing shop; it is parsed as data, never executed.
    const script = [...doc.scripts].find((s) => s.textContent.includes("const products="));
    let products = [];
    try { products = JSON.parse(script?.textContent.match(/const products\s*=\s*(\[[\s\S]*?\]);/)?.[1] || "[]"); } catch {}
    const released = script?.textContent.includes("const swanReleaseApproved=true;") && script?.textContent.includes('const swanCheckoutMode="live";');
    let featured = [];
    try { if (released) featured = JSON.parse(doc.querySelector("#swan-offer-data")?.textContent || "[]"); } catch {}
    for (const offer of featured) {
      const parts = (offer.items || []).map((id) => products.find((p) => p.id === id));
      if (!parts.length || parts.some((p) => !p || p.sold) || !/^https:\/\/buy\.stripe\.com\/(?!test_)/.test(offer.link || "")) continue;
      const dest = new URL("#jewelry", base);
      dest.searchParams.set("utm_source", "lovewinsera-love");
      dest.searchParams.set("utm_medium", "website");
      dest.searchParams.set("utm_campaign", "mondays-swan-song-2026-12-14");
      dest.searchParams.set("utm_content", offer.key);
      offers.push({
        title: offer.name + " · $" + offer.price,
        images: parts.map((p) => ({ src: url(p.image, base), alt: p.name })),
        href: dest.href,
        description: offer.regularPrice ? "Both handcrafted pairs · Save $" + (offer.regularPrice - offer.price) + " · Standard U.S. shipping included · Surprise gift" : "Handcrafted · Standard U.S. shipping included",
        cta: "Shop featured jewelry →", published: offer.published || "", priority: offer.key === "defiant-duo" ? 2 : 1,
      });
    }
    for (const p of products) {
      if (p.sold || p.featured || !p.name) continue;
      offers.push({ title: "Piece " + String(p.id).padStart(2, "0") + " · " + p.name, image: url(p.image, base), alt: p.name, href: url("#products", base), description: "One of a kind · New & reclaimed elements", published: p.published || "", cta: "Explore jewelry →" });
    }
    const available = offers.filter((o) => o.title && o.href);
    available.sort((a, b) => (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0) || (b.priority || 0) - (a.priority || 0));
    const departments = [...doc.querySelectorAll("#departments .department-card")].map((el) => {
      const img = el.querySelector("img");
      return { title: el.querySelector("h2")?.textContent.trim(), image: img ? url(img.getAttribute("src"), base) : null, svg: el.querySelector(".department-art svg"), href: url(el.getAttribute("href"), base), description: el.querySelector("p")?.textContent.trim(), cta: el.querySelector(".department-cta")?.textContent.trim() || "Explore department →" };
    }).filter((x) => x.title && x.href);
    return { available, departments };
  };

  // ---- Card renderers using the original Canva frame artwork ----
  const magCard = (c, i) => {
    const a = external(node("a", "mag-card"), c.href);
    a.append(image(IMG(MAG_FRAMES[i % 3], 800), "", "frame"));
    const photo = node("div", "photo");
    if (c.image) photo.append(image(c.image, c.alt));
    const body = node("div", "mag-body");
    if (c.date) body.append(node("p", "eyebrow", c.date));
    body.append(node("h3", "", c.title));
    a.append(photo, body, image(IMG(MAG_RULE, 400), "", "rule"));
    return a;
  };
  const shopCard = (c) => {
    const a = external(node("a", "shop-card"), c.href);
    const board = node("div", "frame-board");
    board.append(image(IMG(SHOP_FRAME, 900), "", "frame"));
    const photo = node("div", "photo");
    if (c.images?.length) for (const p of c.images) { if (p.src) photo.append(image(p.src, p.alt)); }
    else if (c.image) photo.append(image(c.image, c.alt));
    else if (c.svg) { const s = cloneSvg(c.svg); if (s) { s.setAttribute("aria-hidden", "true"); photo.append(s); } }
    board.append(photo, image(IMG(SHOP_PLATE, 900), "", "plate"), node("h3", "", c.title));
    const body = node("div", "body");
    if (c.description) body.append(node("p", "", c.description));
    body.append(node("span", "cta", c.cta));
    a.append(board, body);
    return a;
  };

  const fail = (status, label, href) => {
    status.hidden = false;
    status.replaceChildren(document.createTextNode("Live preview unavailable right now. "), external(node("a", "", label), href));
  };

  async function renderBlog(panel) {
    const status = panel.querySelector(".status");
    const count = Number(panel.dataset.count) || 3;
    try {
      const entries = blogCards(await getDoc("blog"));
      if (!entries.length) throw Error("No articles");
      panel.replaceChildren(...entries.slice(0, count).map(magCard));
      panel.dataset.state = "ready";
    } catch (e) { panel.dataset.state = "error"; fail(status, "Read the magazine on lovewinsera.com →", SOURCES.blog.base); }
  }
  async function renderShop(panel) {
    const grid = panel.querySelector(".cards"), dept = panel.querySelector(".department-grid"), status = panel.querySelector(".status");
    const count = Number(panel.dataset.count) || 1;
    try {
      const data = shopData(await getDoc("shop"));
      if (!data.available.length) throw Error("No listings");
      grid.replaceChildren(...data.available.slice(0, count).map(shopCard));
      status.hidden = true;
      if (data.departments.length) dept.replaceChildren(...data.departments.map(shopCard));
      panel.dataset.state = "ready";
    } catch (e) { panel.dataset.state = "error"; fail(status, "Visit the storefront on lovewinsera.com →", SOURCES.shop.base); }
  }

  document.querySelectorAll('[data-feed="blog"]').forEach(renderBlog);
  document.querySelectorAll('[data-feed="shop"]').forEach(renderShop);
  document.querySelectorAll(".menu a").forEach((a) => a.addEventListener("click", () => { a.closest("details").open = false; }));
})();
