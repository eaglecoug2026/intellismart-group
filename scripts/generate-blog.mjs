// Builds the blog from the articles saved in blog-content/articles/:
//   /blog/, /blog/<slug>/, redirects for moved articles, the legacy blog.html
//   redirect and /sitemap.xml
// Run by .github/workflows/write-blog-article.yml after each new article.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";

const ARTICLES_DIR = "blog-content/articles";
const SITE_URL = "https://solideohq.com";
const SITE_NAME = "Soli Deo";
// Staffing articles ("section": "staffing" in their JSON) live on the staffing
// site again (12/23/2026). Here each one is only a small page at its old
// address that sends visitors and search engines to the same slug over there.
const STAFFING_SITE_URL = "https://intellismartstaffing.com";

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isoDay(isoDate) {
  return String(isoDate || "").slice(0, 10);
}

function layout({ title, description, canonical, body, image, ogType = "website", jsonLd }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${image || `${SITE_URL}/images/solideo-og.png`}">
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css?v=20261111-assessment">
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body>
  <nav class="nav blog-nav">
    <a class="logo" href="/">${SITE_NAME}</a>
    <a class="back" href="/">Back to Home</a>
  </nav>
${body}
  <footer>© Intellismart Group LLC dba ${SITE_NAME}</footer>
</body>
</html>
`;
}

function blogIndex(articles) {
  const cards = articles.map((article) => `
        <a class="blog-card" href="/blog/${article.slug}/" itemscope itemtype="https://schema.org/BlogPosting">
          ${article.image ? `<img src="${article.image}" alt="${escapeHtml(article.title)}" loading="lazy" itemprop="image">` : ""}
          <span>
            <time datetime="${article.isoDate}" itemprop="datePublished">${escapeHtml(article.date)}</time>
            <strong itemprop="headline">${escapeHtml(article.title)}</strong>
            <em itemprop="description">${escapeHtml(article.excerpt)}</em>
          </span>
        </a>`).join("\n");

  return layout({
    title: `Automation Blog | ${SITE_NAME}`,
    description: "Practical guidance from Soli Deo on AI readiness, automation, and putting AI to work in your business.",
    canonical: `${SITE_URL}/blog/`,
    body: `
  <main class="blog-main">
    <header class="blog-header">
      <div class="label">Insights</div>
      <h1>From the Blog</h1>
      <p>Practical guidance on AI readiness, automation, and putting AI to work in your business.</p>
    </header>

    <section class="blog-list" aria-label="${SITE_NAME} blog articles">
${cards}
    </section>
  </main>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: SITE_NAME,
      url: `${SITE_URL}/blog/`,
      blogPost: articles.map((article) => ({
        "@type": "BlogPosting",
        headline: article.title,
        description: article.excerpt,
        datePublished: article.isoDate,
        image: article.image || undefined,
        url: `${SITE_URL}/blog/${article.slug}/`,
      })),
    },
  });
}

// Articles about the close, reconciliations and AP link to the accounting automation page.
const ACCOUNTING_ARTICLES = new Set([
  "top-automation-opportunities-finance-teams", "automation-accounting-monthly-close",
  "fully-automate-monthly-close-without-risk", "can-ai-automate-financial-close",
  "automating-bank-recs", "sync-cash-flow-reports", "reduce-manual-invoice-processing",
  "ai-document-data-extraction-in-practice", "how-to-streamline-purchase-approvals",
  "automate-sales-commission-calculations", "quickbooks-workflow-automation-that-actually-holds-up",
  "how-to-calculate-automation-savings",
]);

function serviceLink(article) {
  if (isNetSuiteArticle(article)) {
    return `<p class="blog-cta-more">Working in NetSuite? <a href="/netsuite-integration/">See our NetSuite integration services</a>.</p>`;
  }
  if (ACCOUNTING_ARTICLES.has(article.slug)) {
    return `<p class="blog-cta-more">Automating your close? <a href="/accounting-automation/">See our accounting automation services</a>.</p>`;
  }
  return `<p class="blog-cta-more">Planning an automation project? <a href="/ai-automation-consulting/">See our AI automation consulting services</a>.</p>`;
}

// Articles about NetSuite or ERP work link to the NetSuite integration service page.
function isNetSuiteArticle(article) {
  return /netsuite|suitelet|suitescript|\berp\b/i.test(`${article.slug} ${article.title} ${article.keyword || ""}`);
}

// Google shows about 60 characters of a title, so the site name is added only when it fits.
function articleTitle(article) {
  const withSite = `${article.title} | ${SITE_NAME}`;
  return withSite.length <= 60 ? withSite : article.title;
}

// Staffing articles (moved over from intellismartstaffing.com, "section":
// "staffing" in their JSON) end with the staffing search box; every other
// article ends with the free automation assessment.
function articleCta(article) {
  if (article.section === "staffing") {
    return `<aside class="blog-cta">
        <h2>Need to fill a role?</h2>
        <p>Tell us the role, the coverage window and your company size. We'll follow up with the best next step for building your shortlist of vetted remote candidates.</p>
        <a class="blog-cta-button" href="/staffing/#contact">Start a search</a>
      </aside>`;
  }
  return `<aside class="blog-cta">
        <h2>See what automation could save your business</h2>
        <p>Request a free Business Automation Opportunity Assessment. Tell us about one process and we'll send you your top three automation opportunities, the hours and costs they could save, and a recommended approach with a preliminary cost range.</p>
        <a class="blog-cta-button" href="/?from=${encodeURIComponent(`blog/${article.slug}`)}#assessment">Request your free assessment</a>
        ${serviceLink(article)}
      </aside>`;
}

function articlePage(article) {
  const canonical = `${SITE_URL}/blog/${article.slug}/`;
  return layout({
    title: articleTitle(article),
    description: article.excerpt,
    canonical,
    ogType: "article",
    image: article.image,
    body: `
  <main class="blog-main">
    <article class="blog-article" itemscope itemtype="https://schema.org/BlogPosting">
      <a class="blog-back-link" href="/blog/">Back to blog</a>
      <header class="blog-article-header">
        <time datetime="${article.isoDate}" itemprop="datePublished">${escapeHtml(article.date)}</time>
        <h1 itemprop="headline">${escapeHtml(article.title)}</h1>
        <p itemprop="description">${escapeHtml(article.excerpt)}</p>
      </header>
      ${article.image ? `<img class="blog-article-image" src="${article.image}" alt="${escapeHtml(article.title)}" itemprop="image">` : ""}
      <div class="blog-article-content" itemprop="articleBody">
${article.content || ""}
      </div>
      ${articleCta(article)}
    </article>
  </main>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.excerpt,
      datePublished: article.isoDate,
      image: article.image || undefined,
      url: canonical,
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
      },
    },
  });
}

function legacyBlogRedirect() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SITE_NAME} Blog</title>
  <meta name="robots" content="noindex, follow">
  <meta http-equiv="refresh" content="0; url=/blog/">
  <link rel="canonical" href="${SITE_URL}/blog/">
</head>
<body>
  <p>The ${SITE_NAME} blog has moved to <a href="/blog/">/blog/</a>.</p>
</body>
</html>
`;
}

// Articles that moved to a new slug (old slug -> new slug). Each run writes a
// small page at the old address that sends visitors and search engines to the
// new one. These pages are not listed on the blog index or in the sitemap.
const REDIRECTS = {
  "business-automation-las-vegas-where-to-start": "business-automation-phoenix-where-to-start",
  "business-automation-las-vegas-24-7-operations": "business-automation-phoenix-24-7-operations",
  "business-automation-las-vegas-convention-spikes": "business-automation-phoenix-seasonal-peaks",
};

// A staffing article's old address here -> the same slug on the staffing site.
function staffingArticleRedirect(article) {
  const url = `${STAFFING_SITE_URL}/blog/${article.slug}/`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(article.title)}</title>
  <meta name="robots" content="noindex, follow">
  <meta http-equiv="refresh" content="0; url=${url}">
  <link rel="canonical" href="${url}">
  <script>location.replace(${JSON.stringify(url)});</script>
</head>
<body>
  <p>This article is on the IntelliSmart Staffing blog: <a href="${url}">${escapeHtml(article.title)}</a>.</p>
</body>
</html>
`;
}

function movedArticleRedirect(newSlug) {
  const path = `/blog/${newSlug}/`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Page moved | ${SITE_NAME}</title>
  <meta name="robots" content="noindex, follow">
  <meta http-equiv="refresh" content="0; url=${path}">
  <link rel="canonical" href="${SITE_URL}${path}">
  <script>location.replace(${JSON.stringify(path)});</script>
</head>
<body>
  <p>This article has moved to <a href="${path}">${SITE_URL}${path}</a>.</p>
</body>
</html>
`;
}

function sitemap(articles) {
  const articleUrls = articles.map((article) => `  <url>
    <loc>${SITE_URL}/blog/${article.slug}/</loc>
    <lastmod>${isoDay(article.isoDate)}</lastmod>
    <priority>0.6</priority>
  </url>`).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>2026-09-24</lastmod>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/netsuite-integration/</loc>
    <lastmod>2026-11-12</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/ai-automation-consulting/</loc>
    <lastmod>2026-11-12</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/outsourced-accounting/</loc>
    <lastmod>2026-11-18</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/accounting-automation/</loc>
    <lastmod>2026-11-12</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/staffing/</loc>
    <lastmod>2026-12-02</lastmod>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${SITE_URL}/demos/</loc>
    <lastmod>2026-11-12</lastmod>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${SITE_URL}/blog/</loc>
    <lastmod>${isoDay(articles[0]?.isoDate) || "2026-09-24"}</lastmod>
    <priority>0.8</priority>
  </url>
${articleUrls}
</urlset>
`;
}

// Every article (archived from Soro, or written by scripts/blog-writer) is a
// JSON file in blog-content/articles/. Newest first.
async function loadArticles() {
  const files = (await readdir(ARTICLES_DIR)).filter((f) => f.endsWith(".json"));
  const articles = await Promise.all(files.map(async (f) => JSON.parse(await readFile(`${ARTICLES_DIR}/${f}`, "utf8"))));
  for (const article of articles) {
    if (article.image?.startsWith("/")) article.image = `${SITE_URL}${article.image}`;
  }
  return articles.sort((a, b) => new Date(b.isoDate) - new Date(a.isoDate));
}

const everyArticle = await loadArticles();
// The blog index, the sitemap and the article pages are automation only.
const articles = everyArticle.filter((article) => article.section !== "staffing");
const staffingArticles = everyArticle.filter((article) => article.section === "staffing");

await rm("blog", { recursive: true, force: true });
await mkdir("blog", { recursive: true });
await writeFile("blog/index.html", blogIndex(articles));
await writeFile("blog.html", legacyBlogRedirect());
await writeFile("sitemap.xml", sitemap(articles));

for (const article of articles) {
  await mkdir(`blog/${article.slug}`, { recursive: true });
  await writeFile(`blog/${article.slug}/index.html`, articlePage(article));
}

for (const article of staffingArticles) {
  await mkdir(`blog/${article.slug}`, { recursive: true });
  await writeFile(`blog/${article.slug}/index.html`, staffingArticleRedirect(article));
}

const slugs = new Set(everyArticle.map((article) => article.slug));
let redirects = 0;
for (const [oldSlug, newSlug] of Object.entries(REDIRECTS)) {
  if (slugs.has(oldSlug)) {
    console.warn(`Skipped redirect for ${oldSlug}: an article uses that slug again.`);
    continue;
  }
  if (!articles.some((article) => article.slug === newSlug)) throw new Error(`Redirect target ${newSlug} has no article.`);
  await mkdir(`blog/${oldSlug}`, { recursive: true });
  await writeFile(`blog/${oldSlug}/index.html`, movedArticleRedirect(newSlug));
  redirects += 1;
}

// The staffing page lists the ten newest staffing articles between its
// STAFFING-READING markers, linked straight to the staffing site.
const STAFFING_PAGE = "staffing/index.html";
const staffingPage = await readFile(STAFFING_PAGE, "utf8").catch(() => null);
if (staffingPage) {
  const start = "<!-- STAFFING-READING:START -->";
  const end = "<!-- STAFFING-READING:END -->";
  const list = staffingArticles
    .slice(0, 10)
    .map((article) => `          <li><a href="${STAFFING_SITE_URL}/blog/${article.slug}/">${escapeHtml(article.title)}</a></li>`)
    .join("\n");
  const a = staffingPage.indexOf(start);
  const b = staffingPage.indexOf(end);
  if (a === -1 || b === -1) throw new Error(`${STAFFING_PAGE} is missing its STAFFING-READING markers.`);
  await writeFile(STAFFING_PAGE, `${staffingPage.slice(0, a + start.length)}\n${list}\n${staffingPage.slice(b)}`);
}

console.log(`Generated ${articles.length} blog article pages, ${staffingArticles.length} staffing redirects and ${redirects} moved-article redirects.`);
