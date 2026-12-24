// Automated visual & interactive acceptance probe using local Windows Edge (with Chromium fallback).
// Usage:
//   1. Against static export output (`apps/site/out`):
//      node scripts/screenshot.mjs [sceneOrProbeName...]
//   2. Against a running dev/preview server:
//      node scripts/screenshot.mjs --url http://127.0.0.1:3000 [sceneOrProbeName...]
// Outputs PNG screenshots to `artifacts/screens/` and exits non-zero if any assertion fails.

import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const OUT_DIR = "apps/site/out";
const SHOT_DIR = "artifacts/screens";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".md": "text/markdown; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parseCliArgs(argv) {
  let targetOrigin = null;
  const requested = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--url") {
      const next = argv[i + 1];
      if (!next) {
        throw new Error("Missing URL value after --url (expected e.g. --url http://127.0.0.1:3000)");
      }
      targetOrigin = next.replace(/\/+$/, "");
      i += 1;
    } else if (arg.startsWith("--url=")) {
      targetOrigin = arg.slice("--url=".length).replace(/\/+$/, "");
    } else if (!arg.startsWith("--")) {
      requested.push(arg);
    }
  }

  return { targetOrigin, requested };
}

function resolveStaticFile(pathname) {
  let decodedPath = "/";
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    decodedPath = pathname;
  }

  const safeRelative = normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const candidates = [
    join(OUT_DIR, safeRelative),
    join(OUT_DIR, `${safeRelative}.html`),
    join(OUT_DIR, safeRelative, "index.html"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

async function startStaticOutServer() {
  if (!existsSync(join(OUT_DIR, "index.html"))) {
    throw new Error(
      `Static build output not found at ${OUT_DIR}/index.html. Run "pnpm build" first or pass "--url http://127.0.0.1:3000".`,
    );
  }

  const server = createServer((req, res) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const file = resolveStaticFile(reqUrl.pathname);

    if (!file) {
      const notFoundPage = join(OUT_DIR, "404.html");
      if (existsSync(notFoundPage)) {
        res.writeHead(404, { "content-type": MIME_TYPES[".html"] });
        res.end(readFileSync(notFoundPage));
        return;
      }
      res.writeHead(404, { "content-type": MIME_TYPES[".txt"] });
      res.end("404 Not Found");
      return;
    }

    const mime = MIME_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
    res.writeHead(200, { "content-type": mime });
    res.end(readFileSync(file));
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind ephemeral local port for static screenshot server.");
  }

  return {
    origin: `http://127.0.0.1:${String(address.port)}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
      }),
  };
}

const desktop = { viewport: { width: 1440, height: 900 }, colorScheme: "light" };
const darkDesktop = { viewport: { width: 1440, height: 900 }, colorScheme: "dark" };
const mobile = {
  viewport: { width: 390, height: 844 },
  colorScheme: "light",
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};

function isToolRoute(path) {
  const clean = path.split(/[?#]/)[0];
  return /\/(compatibility|space-simulator)\/?$/.test(clean);
}

async function createConfiguredContext(browser, contextOptions) {
  const context = await browser.newContext({
    ...contextOptions,
    reducedMotion: "reduce",
    acceptDownloads: true,
  });

  if (contextOptions.colorScheme === "dark") {
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem("powerrackwiki:theme", "dark");
      } catch {
        // ignore storage errors
      }
      const applyDarkClass = () => {
        if (document.documentElement) {
          document.documentElement.classList.add("dark");
          document.documentElement.classList.remove("light");
        }
      };
      if (document.documentElement) {
        applyDarkClass();
      } else {
        window.addEventListener("DOMContentLoaded", applyDarkClass, { once: true });
      }
    });
  } else {
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem("powerrackwiki:theme", "light");
      } catch {
        // ignore storage errors
      }
    });
  }

  return context;
}

async function waitForStablePaint(page, fullPage) {
  await page.evaluate(() => document.fonts.ready);

  if (fullPage) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += Math.max(240, Math.floor(window.innerHeight / 2))) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      // Also trigger lazy-loaded images inside horizontal carousels so all slides decode cleanly
      const scrollers = [...document.querySelectorAll("*")].filter((el) => el.scrollWidth > el.clientWidth + 20);
      for (const el of scrollers) {
        el.scrollIntoView({ block: "center" });
        await new Promise((resolve) => setTimeout(resolve, 40));
        for (let x = 0; x <= el.scrollWidth; x += Math.max(200, Math.floor(el.clientWidth * 0.8))) {
          el.scrollLeft = x;
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
        el.scrollLeft = 0;
      }
      window.scrollTo(0, 0);
    });
    await page.waitForLoadState("networkidle").catch(() => undefined);
  }

  await page.evaluate(async () => {
    const imgs = [...document.images];
    const decodeAll = Promise.all(imgs.map((img) => img.decode().catch(() => undefined))).then(() => true);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(false), 5000));
    await Promise.race([decodeAll, timeout]);
  });

  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function runUniversalProbes(page, scenePath) {
  const failures = [];

  // 1. Zero horizontal overflow
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(
      `horizontal overflow: scrollWidth=${String(overflow.scrollWidth)} > clientWidth=${String(overflow.clientWidth)}`,
    );
  }

  // 2. Zero broken images (complete && naturalWidth > 0)
  const brokenImages = await page.evaluate(() => {
    const broken = [];
    for (const img of document.images) {
      if (!img.complete || img.naturalWidth <= 0) {
        broken.push(img.getAttribute("src") || img.alt || "<unknown img>");
      }
    }
    return broken;
  });
  if (brokenImages.length > 0) {
    failures.push(`broken images (${String(brokenImages.length)}): ${brokenImages.slice(0, 5).join(", ")}`);
  }

  // 3. Tool-page community compliance: 0 standalone "App", 0 ads / affiliate big CTA buttons
  if (isToolRoute(scenePath)) {
    const compliance = await page.evaluate(() => {
      const visibleText = document.body.innerText ?? "";
      const appMatch = /\bApp\b/i.exec(visibleText);

      const adScripts = [...document.querySelectorAll("script[src], iframe[src], ins")].filter((el) => {
        const src = (el.getAttribute("src") ?? "").toLowerCase();
        const cls = (el.getAttribute("class") ?? "").toLowerCase();
        return (
          src.includes("googlesyndication") ||
          src.includes("doubleclick") ||
          src.includes("mediavine") ||
          src.includes("adthrive") ||
          src.includes("raptive") ||
          src.includes("ezoic") ||
          src.includes("amazon-adsystem") ||
          cls.includes("adsbygoogle")
        );
      });

      const affiliateLinks = [...document.querySelectorAll("a[href]")].filter((a) => {
        const rel = (a.getAttribute("rel") ?? "").toLowerCase();
        const href = (a.getAttribute("href") ?? "").toLowerCase();
        return (
          rel.split(/\s+/).includes("sponsored") ||
          href.includes("a_aid=") ||
          href.includes("tag=") ||
          href.includes("amazon.com/s?")
        );
      });

      return {
        appMatch: appMatch ? appMatch[0] : null,
        adCount: adScripts.length,
        affiliateCount: affiliateLinks.length,
      };
    });

    if (compliance.appMatch !== null) {
      failures.push(`tool page contains forbidden standalone word "${compliance.appMatch}"`);
    }
    if (compliance.adCount > 0) {
      failures.push(`tool page contains ${String(compliance.adCount)} ad element(s)`);
    }
    if (compliance.affiliateCount > 0) {
      failures.push(`tool page contains ${String(compliance.affiliateCount)} affiliate/sponsored link(s)`);
    }
  }

  return failures;
}

function assertCondition(condition, message, failures) {
  if (!condition) {
    failures.push(message);
  }
}

async function selectRadixOption(page, triggerLocator, optionTextRegex) {
  await triggerLocator.click();
  const option = page.getByRole("option", { name: optionTextRegex }).first();
  await option.waitFor({ state: "visible", timeout: 5000 });
  await option.click();
  await page.waitForTimeout(150);
}

const SPACE_CONFLICT_QUERY = "rw=120&rd=240&rh=96&mt=0.75&obs=3&uh=70&bl=86.6&rkh=93&rkd=30&rkw=47";

const SCENES = {
  // 1. Homepage (5 scenes)
  "home-desktop": { context: desktop, path: "/", fullPage: true },
  "home-dark": { context: darkDesktop, path: "/", fullPage: true },
  "home-mobile": { context: mobile, path: "/", fullPage: true },
  "home-de-desktop": { context: desktop, path: "/de/", fullPage: true },
  "home-ja-desktop": { context: desktop, path: "/ja/", fullPage: true },

  // 2. Compatibility Matrix (5 scenes)
  "compat-discover-desktop": {
    context: desktop,
    path: "/compatibility/",
    fullPage: true,
    maxHeight: 2400,
    act: async (page, failures) => {
      // Interactively select REP Fitness -> PR-5000
      const selectTriggers = page.locator('main button[role="combobox"]');
      await selectRadixOption(page, selectTriggers.nth(0), /^REP Fitness$/i);
      await selectRadixOption(page, selectTriggers.nth(1), /PR-5000/i);

      // Search or locate Rogue Monster single-pin J-Cup & inspect it so the 2D cross-section shows L2 + 0.45mm UHMW + safety alert
      const jcupCard = page.locator("main section div.rounded-xl", { hasText: /Monster Sandwich J-Cup Pair/i }).first();
      await jcupCard.waitFor({ state: "visible", timeout: 5000 });
      const jcupText = await jcupCard.innerText();
      assertCondition(/L2 Minor Play/i.test(jcupText), "REP PR-5000 + Rogue Monster J-Cup missing L2 badge", failures);
      assertCondition(
        /0\.45\s*mm/i.test(jcupText),
        "REP PR-5000 + Rogue Monster J-Cup missing 0.45mm UHMW shim recommendation",
        failures,
      );
      const jcupSafetyVisible = await jcupCard.locator('[data-safety-warning][role="alert"]').isVisible();
      assertCondition(
        jcupSafetyVisible,
        "REP PR-5000 + Rogue Monster J-Cup missing mandatory uncollapsible safety warning banner",
        failures,
      );

      // Click Inspect Diagram on the J-Cup so top cross-section diagram showcases the 0.45mm shim + safety banner
      await jcupCard.getByRole("button", { name: /Inspect Diagram|Inspecting/i }).click();
      await page.waitForTimeout(150);

      // Verify Rogue Monster dual-pin Spotter Arms 2.0 is L4 with 3.2mm drift
      const spotterCard = page
        .locator("main section div.rounded-xl", { hasText: /Monster Safety Spotter Arms 2\.0/i })
        .first();
      await spotterCard.waitFor({ state: "visible", timeout: 5000 });
      const spotterText = await spotterCard.innerText();
      assertCondition(
        /L4 Incompatible/i.test(spotterText),
        "REP PR-5000 + Rogue Monster Spotter Arms 2.0 missing L4 badge",
        failures,
      );
      assertCondition(
        /3\.2\s*mm/i.test(spotterText),
        "REP PR-5000 + Rogue Monster Spotter Arms 2.0 missing 3.2mm drift readout",
        failures,
      );
    },
  },
  "compat-diff-desktop": {
    context: desktop,
    path: "/compatibility/",
    fullPage: true,
    act: async (page, failures) => {
      // Click Compare Rack A vs B segmented control button (defaults to Rogue Monster vs REP PR-5000)
      const diffTab = page.getByRole("button", { name: /Compare Rack A vs B/i }).first();
      await diffTab.click();
      await page.waitForTimeout(200);

      const mainText = await page.locator("main").innerText();
      assertCondition(/Rogue Fitness Monster/i.test(mainText), "Diff view missing Rogue Monster series", failures);
      assertCondition(/REP Fitness PR-5000/i.test(mainText), "Diff view missing REP PR-5000 series", failures);
      assertCondition(
        /Directional asymmetry detected/i.test(mainText),
        "Diff view missing directional asymmetry banner",
        failures,
      );
      const svgCount = await page.locator("main svg").count();
      assertCondition(
        svgCount >= 2,
        `Expected >=2 2D cross-section SVGs in diff view, got ${String(svgCount)}`,
        failures,
      );
    },
  },
  "compat-mobile": {
    context: mobile,
    path: "/compatibility/?r=rep-pr-5000&a=rogue-monster-sandwich-j-cup",
    fullPage: true,
    maxHeight: 2400,
  },
  "compat-de-mobile": {
    context: mobile,
    path: "/de/compatibility/?r=rep-pr-5000&a=rogue-monster-sandwich-j-cup",
    fullPage: true,
    maxHeight: 2400,
  },
  "compat-dark": {
    context: darkDesktop,
    path: "/compatibility/?r=rep-pr-5000&a=rogue-monster-sandwich-j-cup",
    fullPage: true,
    maxHeight: 2400,
  },

  // 3. 2D Garage Space Simulator (6 scenes)
  "space-conflict-desktop": {
    context: desktop,
    path: `/space-simulator/?${SPACE_CONFLICT_QUERY}`,
    fullPage: true,
    act: async (page, failures) => {
      const ohpStatus = await page.locator('[data-check-id="overhead_press"]').getAttribute("data-check-status");
      const pullupStatus = await page.locator('[data-check-id="pullup_headroom"]').getAttribute("data-check-status");
      assertCondition(
        ohpStatus === "danger",
        `Expected OHP status=danger in conflict scenario, got ${String(ohpStatus)}`,
        failures,
      );
      assertCondition(
        pullupStatus === "danger",
        `Expected pull-up status=danger in conflict scenario, got ${String(pullupStatus)}`,
        failures,
      );
    },
  },
  "space-resolved-desktop": {
    context: desktop,
    path: `/space-simulator/?${SPACE_CONFLICT_QUERY}`,
    fullPage: true,
    act: async (page, failures) => {
      // Verify initial red lights before interactive fix
      const beforePullup = await page.locator('[data-check-id="pullup_headroom"]').getAttribute("data-check-status");
      const beforeRack = await page.locator('[data-check-id="rack_height"]').getAttribute("data-check-status");
      assertCondition(
        beforePullup === "danger",
        `Expected initial pullup=danger, got ${String(beforePullup)}`,
        failures,
      );
      assertCondition(
        beforeRack === "danger",
        `Expected initial rack_height=danger, got ${String(beforeRack)}`,
        failures,
      );

      // Capture side-view 2D blueprint SVG markup before click to verify instant blueprint redraw
      const sideSvgBefore = await page.locator('main svg[role="img"]').nth(1).innerHTML();

      // Interactively click quick-fix "Switch to 80" Rack" and "Invert Pull-Up (-6")"
      await page
        .getByRole("button", { name: /Switch to 80" Rack/i })
        .first()
        .click();
      await page
        .getByRole("button", { name: /Invert Pull-Up \(-6"\)/i })
        .first()
        .click();
      await page.waitForTimeout(100);

      const afterRack = await page.locator('[data-check-id="rack_height"]').getAttribute("data-check-status");
      const afterPullup = await page.locator('[data-check-id="pullup_headroom"]').getAttribute("data-check-status");
      const sideSvgAfter = await page.locator('main svg[role="img"]').nth(1).innerHTML();

      assertCondition(
        afterRack === "safe",
        `Expected rack_height=safe after 80" switch, got ${String(afterRack)}`,
        failures,
      );
      assertCondition(
        afterPullup === "safe",
        `Expected pullup_headroom=safe after 80" + inverted pull-up, got ${String(afterPullup)}`,
        failures,
      );
      assertCondition(
        sideSvgBefore !== sideSvgAfter,
        "Expected side-view 2D SVG blueprint to redraw immediately after clicking quick fixes",
        failures,
      );
    },
  },
  "space-narrow-9ft-desktop": {
    context: desktop,
    path: "/space-simulator/?rw=108&rd=240&rh=96&mt=0.75&uh=70&bl=86.6&rkh=80&rkd=30&rkw=47",
    fullPage: true,
    act: async (page, failures) => {
      const beforePlate = await page.locator('[data-check-id="plate_loading"]').getAttribute("data-check-status");
      assertCondition(
        beforePlate === "danger",
        `Expected 9ft narrow garage plate_loading=danger with 86.6" bar, got ${String(beforePlate)}`,
        failures,
      );

      // Interactively click "Use 72" Short Bar" quick fix
      await page
        .getByRole("button", { name: /Use 72" Short Bar/i })
        .first()
        .click();
      await page.waitForTimeout(100);

      const afterPlate = await page.locator('[data-check-id="plate_loading"]').getAttribute("data-check-status");
      assertCondition(
        afterPlate === "safe" || afterPlate === "warn",
        `Expected plate_loading=safe|warn after switching to 72" short bar, got ${String(afterPlate)}`,
        failures,
      );
    },
  },
  "space-mobile": { context: mobile, path: `/space-simulator/?${SPACE_CONFLICT_QUERY}`, fullPage: true },
  "space-dark": { context: darkDesktop, path: `/space-simulator/?${SPACE_CONFLICT_QUERY}`, fullPage: true },
  "space-ja-mobile": { context: mobile, path: `/ja/space-simulator/?${SPACE_CONFLICT_QUERY}`, fullPage: true },

  // 4. Encyclopedia Pages (8 scenes)
  "racks-desktop": { context: desktop, path: "/racks/", fullPage: true, maxHeight: 2400 },
  "rack-detail-desktop": { context: desktop, path: "/racks/rogue-rm-4/", fullPage: true },
  "rack-detail-noaff-desktop": {
    context: desktop,
    path: "/racks/eleiko-prestera-power-rack/",
    fullPage: true,
    act: async (page, failures) => {
      const text = await page.locator("main").innerText();
      assertCondition(
        /Alternative|In-Stock|Same-Spec|Compatible/i.test(text),
        "Eleiko no-affiliate detail page missing same-spec alternatives module",
        failures,
      );
    },
  },
  "rack-detail-prx-desktop": {
    context: desktop,
    path: "/racks/prx-profile-pro-v2-folding/",
    fullPage: true,
    act: async (page, failures) => {
      const text = await page.locator("main").innerText();
      assertCondition(/V2/i.test(text), "PRx Profile PRO V2 page missing V2 generational spec info", failures);
      assertCondition(/73"|89"|90"|96"/i.test(text), "PRx Profile PRO V2 page missing folded variant matrix", failures);
    },
  },
  "vs-desktop": { context: desktop, path: "/vs/rogue-rm-4-vs-rep-pr-5000-4-post/", fullPage: true },
  "country-de-desktop": { context: desktop, path: "/de/countries/de/", fullPage: true },
  "open-data-desktop": { context: desktop, path: "/data/", fullPage: true },
  "racks-mobile": { context: mobile, path: "/racks/", fullPage: true, maxHeight: 2400 },
};

async function runShareLinkProbe(browser, baseOrigin) {
  const failures = [];
  const contextA = await createConfiguredContext(browser, desktop);
  const pageA = await contextA.newPage();
  const errorsA = [];
  pageA.on("pageerror", (e) => errorsA.push(e.message));
  pageA.on("console", (m) => {
    if (m.type() === "error") errorsA.push(m.text());
  });

  try {
    await pageA.goto(`${baseOrigin}/space-simulator/`, { waitUntil: "networkidle" });
    await pageA.evaluate(() => document.fonts.ready);

    // Interactively modify room preset (Low Basement), rack height (72"), pull-up (Inverted -6"), barbell (72" Short)
    await pageA.getByRole("button", { name: /Low Basement/i }).click();
    await pageA.getByRole("button", { name: /72" Short/i }).click();
    await pageA.getByRole("button", { name: /Inverted \(-6"\)/i }).click();
    const rackHeightInput = pageA.locator('aside input[aria-label="Rack Height"]');
    await rackHeightInput.fill("72");
    await rackHeightInput.blur();
    await pageA.waitForTimeout(200);

    const shareUrl = pageA.url();
    const parsedShare = new URL(shareUrl);
    assertCondition(
      parsedShare.search.length > 5,
      `Expected non-empty query string after edits, got "${parsedShare.search}"`,
      failures,
    );

    const snapshotA = await pageA.evaluate(() => {
      const readInput = (label) => {
        const el = document.querySelector(`aside input[aria-label="${label}"]`);
        return el ? el.value : null;
      };
      const statuses = Object.fromEntries(
        [...document.querySelectorAll("[data-check-id]")].map((el) => [
          el.getAttribute("data-check-id"),
          el.getAttribute("data-check-status"),
        ]),
      );
      return {
        roomWidth: readInput("Room Width"),
        roomDepth: readInput("Room Depth"),
        roomHeight: readInput("Ceiling Height"),
        rackHeight: readInput("Rack Height"),
        statuses,
      };
    });

    // Open a brand-new isolated context at the exact shared URL and verify 100% reproduction
    const contextB = await createConfiguredContext(browser, desktop);
    const pageB = await contextB.newPage();
    const errorsB = [];
    pageB.on("pageerror", (e) => errorsB.push(e.message));
    pageB.on("console", (m) => {
      if (m.type() === "error") errorsB.push(m.text());
    });

    try {
      await pageB.goto(shareUrl, { waitUntil: "networkidle" });
      await pageB.waitForTimeout(200);

      const snapshotB = await pageB.evaluate(() => {
        const readInput = (label) => {
          const el = document.querySelector(`aside input[aria-label="${label}"]`);
          return el ? el.value : null;
        };
        const statuses = Object.fromEntries(
          [...document.querySelectorAll("[data-check-id]")].map((el) => [
            el.getAttribute("data-check-id"),
            el.getAttribute("data-check-status"),
          ]),
        );
        return {
          roomWidth: readInput("Room Width"),
          roomDepth: readInput("Room Depth"),
          roomHeight: readInput("Ceiling Height"),
          rackHeight: readInput("Rack Height"),
          statuses,
        };
      });

      const invertedPressed = await pageB
        .getByRole("button", { name: /Inverted \(-6"\)/i })
        .getAttribute("aria-pressed");
      const shortBarPressed = await pageB.getByRole("button", { name: /72" Short/i }).getAttribute("aria-pressed");

      assertCondition(
        JSON.stringify(snapshotA) === JSON.stringify(snapshotB),
        `Share URL failed to reproduce state: before=${JSON.stringify(snapshotA)} after=${JSON.stringify(snapshotB)}`,
        failures,
      );
      assertCondition(
        invertedPressed === "true",
        `Expected Inverted (-6") pressed in shared page, got ${String(invertedPressed)}`,
        failures,
      );
      assertCondition(
        shortBarPressed === "true",
        `Expected 72" Short pressed in shared page, got ${String(shortBarPressed)}`,
        failures,
      );

      // Corrupted URL parameter recovery probe: ?w=abc&h=-99
      await pageB.goto(`${baseOrigin}/space-simulator/?w=abc&h=-99`, { waitUntil: "networkidle" });
      await pageB.waitForTimeout(200);

      const warningBannerVisible = await pageB.locator('main [role="status"]').first().isVisible();
      const svgCount = await pageB.locator("main svg").count();
      assertCondition(
        warningBannerVisible,
        'Corrupted URL "?w=abc&h=-99" did not display fault-tolerance warning banner ([role="status"])',
        failures,
      );
      assertCondition(
        svgCount >= 2,
        `Corrupted URL "?w=abc&h=-99" failed to render 2D blueprint SVGs (count=${String(svgCount)})`,
        failures,
      );
      if (errorsB.length > 0) {
        failures.push(`console/page errors on shared/corrupted URL: ${errorsB.join(" | ")}`);
      }
    } finally {
      await contextB.close();
    }

    if (errorsA.length > 0) {
      failures.push(`console/page errors on origin page: ${errorsA.join(" | ")}`);
    }
  } finally {
    await contextA.close();
  }

  return failures;
}

async function runExportPngProbe(browser, baseOrigin) {
  const failures = [];
  const context = await createConfiguredContext(browser, desktop);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  try {
    await page.goto(`${baseOrigin}/space-simulator/?${SPACE_CONFLICT_QUERY}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    const downloadPromise = page.waitForEvent("download", { timeout: 15000 });
    await page.getByRole("button", { name: /Export Blueprint PNG/i }).click();
    const download = await downloadPromise;

    const targetPath = join(SHOT_DIR, "_probe-blueprint-export.png");
    await download.saveAs(targetPath);

    assertCondition(existsSync(targetPath), `Downloaded PNG not saved at ${targetPath}`, failures);
    if (existsSync(targetPath)) {
      const buf = readFileSync(targetPath);
      const byteSize = buf.byteLength;
      assertCondition(
        byteSize > 10_240,
        `Exported PNG too small: ${String(byteSize)} bytes (expected > 10240)`,
        failures,
      );
      assertCondition(
        buf.subarray(0, 8).equals(PNG_MAGIC),
        "Exported file does not have a valid PNG magic header",
        failures,
      );
      // IHDR width at offset 16..19, height at 20..23 (big-endian uint32)
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      assertCondition(
        width === 1600 && height === 1000,
        `Expected exported PNG dimensions 1600x1000, got ${String(width)}x${String(height)}`,
        failures,
      );
      console.log(
        `  [png-export] file=${download.suggestedFilename()} size=${String(byteSize)}B dims=${String(width)}x${String(height)}`,
      );
    }

    if (errors.length > 0) {
      failures.push(`console/page errors during PNG export: ${errors.join(" | ")}`);
    }
  } finally {
    await context.close();
  }

  return failures;
}

const PROBES = {
  "probe-share-link": runShareLinkProbe,
  "probe-export-png": runExportPngProbe,
};

async function launchEdgeOrChromium() {
  try {
    const browser = await chromium.launch({ channel: "msedge" });
    console.log("Browser: Windows Microsoft Edge (channel: msedge)");
    return browser;
  } catch {
    console.warn("Windows Edge (msedge) channel unavailable; falling back to bundled Chromium.");
    return await chromium.launch();
  }
}

const { targetOrigin, requested } = parseCliArgs(process.argv.slice(2));
const allTargets = new Set([...Object.keys(SCENES), ...Object.keys(PROBES)]);

for (const name of requested) {
  if (!allTargets.has(name)) {
    throw new Error(`Unknown scene/probe "${name}". Available: ${[...allTargets].join(", ")}`);
  }
}

const sceneNames = requested.length > 0 ? requested.filter((n) => n in SCENES) : Object.keys(SCENES);
const probeNames = requested.length > 0 ? requested.filter((n) => n in PROBES) : Object.keys(PROBES);

mkdirSync(SHOT_DIR, { recursive: true });

const staticServer = targetOrigin === null ? await startStaticOutServer() : null;
const baseOrigin = targetOrigin ?? staticServer.origin;
const browser = await launchEdgeOrChromium();

const failedTargets = [];

try {
  for (const name of sceneNames) {
    const scene = SCENES[name];
    const context = await createConfiguredContext(browser, scene.context);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        errors.push(`http ${String(res.status())}: ${res.url()}`);
      }
    });

    try {
      await page.goto(`${baseOrigin}${scene.path}`, { waitUntil: scene.waitUntil ?? "networkidle" });
      await waitForStablePaint(page, false);

      if (scene.act) {
        await scene.act(page, errors);
      }

      await waitForStablePaint(page, scene.fullPage === true);

      const probeFailures = await runUniversalProbes(page, scene.path);
      errors.push(...probeFailures);

      const outputPath = join(SHOT_DIR, `${name}.png`);
      if (typeof scene.maxHeight === "number") {
        const dims = await page.evaluate(() => ({
          w: document.documentElement.clientWidth,
          h: document.documentElement.scrollHeight,
        }));
        await page.screenshot({
          path: outputPath,
          fullPage: true,
          clip: { x: 0, y: 0, width: dims.w, height: Math.min(dims.h, scene.maxHeight) },
        });
      } else {
        await page.screenshot({
          path: outputPath,
          fullPage: scene.fullPage === true,
        });
      }

      if (errors.length > 0) {
        failedTargets.push({ name, errors });
        console.error(`FAIL ${name}: ${errors.join(" | ")}`);
      } else {
        console.log(`PASS ${name} -> ${outputPath}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`exception: ${msg}`);
      failedTargets.push({ name, errors });
      console.error(`FAIL ${name}: ${errors.join(" | ")}`);
    } finally {
      await context.close();
    }
  }

  for (const probeName of probeNames) {
    const probeFn = PROBES[probeName];
    try {
      const errors = await probeFn(browser, baseOrigin);
      if (errors.length > 0) {
        failedTargets.push({ name: probeName, errors });
        console.error(`FAIL ${probeName}: ${errors.join(" | ")}`);
      } else {
        console.log(`PASS ${probeName}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failedTargets.push({ name: probeName, errors: [msg] });
      console.error(`FAIL ${probeName}: ${msg}`);
    }
  }
} finally {
  await browser.close();
  if (staticServer !== null) {
    await staticServer.close();
  }
}

console.log(
  `\nSummary: ${String(sceneNames.length + probeNames.length - failedTargets.length)}/${String(sceneNames.length + probeNames.length)} passed.`,
);

if (failedTargets.length > 0) {
  process.exitCode = 1;
}
