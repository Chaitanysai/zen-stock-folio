// Offline visual check: real routes with a browser-only empty account fixture.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";

// Canvas resolves the browser's HSL channels and composites translucent tints.
function contrastRatios() {
  const ctx = document.createElement("canvas").getContext("2d");
  const vars = getComputedStyle(document.documentElement);
  const paint = (role, alpha = 1) => {
    ctx.fillStyle = "hsl(" + vars.getPropertyValue("--" + role) + " / " + alpha + ")";
    ctx.fillRect(0, 0, 1, 1);
    const channels = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(c => c / 255);
    const [r,g,b] = channels.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126*r + .7152*g + .0722*b + .05;
  };
  const ratio = (a,b) => +(Math.max(a,b)/Math.min(a,b)).toFixed(2);
  const result = {};
  for (const role of ["foreground","muted-foreground","ledger-gold-ink","profit","loss","warning","input","ring"]) {
    result[role] = Math.min(...["card","background","popover"].map(surface => {
      const base = paint(surface);
      const bg = ["profit","loss","warning"].includes(role) ? paint(role,.1) : base;
      return ratio(bg,paint(role));
    }));
  }
  result.action = ratio(paint("primary"),paint("primary-foreground"));
  return result;
}

// Use a temporary copy of the status row for the longer unavailable state.
// The clone is mounted only while measuring, never in the saved screenshots.
function statusGeometry() {
  const badge = document.querySelector(".zf-price-clock");
  const toolbar = document.querySelector(".zf-top");
  const bar = toolbar.getBoundingClientRect();
  const controls = [...toolbar.querySelectorAll("button,a")].filter(el => {
    const r = el.getBoundingClientRect();
    return r.width && (r.left < bar.left || r.right > bar.right ||
      r.top < bar.top || r.bottom > bar.bottom || el.scrollWidth > el.clientWidth + 1);
  });
  function measure(el) {
    const r = el.getBoundingClientRect();
    const children = [...el.children].map(child => child.getBoundingClientRect());
    return {
      inset: Math.min(...children.flatMap(c => [c.left - r.left, r.right - c.right])),
      fits: r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1 &&
        children.every(c => c.top >= r.top && c.bottom <= r.bottom),
    };
  }
  const market = toolbar.querySelector(".zf-market-text");
  const marketRect = market.getBoundingClientRect();
  const sessionVisible = marketRect.width > 1 && market.scrollWidth <= market.clientWidth + 1 &&
    marketRect.left >= bar.left && marketRect.right <= bar.right;
  const normal = measure(badge);
  const row = badge.closest(".zf-page-head");
  const copy = row.cloneNode(true);
  copy.setAttribute("aria-hidden","true");
  copy.style.visibility = "hidden";
  const long = copy.querySelector(".zf-price-clock");
  long.querySelector("span").textContent = "Prices unavailable";
  const time = document.createElement("b");
  time.textContent = "15:30 IST";
  long.append(time);
  row.after(copy);
  const extended = measure(long);
  copy.remove();
  return {normal, extended, sessionVisible, clipped:controls.length};
}

const motion = process.argv.includes("--motion");
const screens = process.argv.includes("--screens");
const features = process.argv.includes("--features") ? await import("./features.mjs") : null;
const baseline = process.argv.includes("--baseline");
const destinations = { dashboard: "", portfolio: "/portfolio", trades: "/trades",
  watchlist: "/watchlist", journal: "/journal", markets: "/charts", ai: "/insights" };
const out = resolve("ledger-qa.local", "p11-" + (screens ? (baseline ? "screens-before" : motion ? "screens-motion" : "screens") : motion ? "correction-motion" : "correction"));
await mkdir(out, { recursive: true });
const server = await createServer({
  configFile: false, cacheDir: features ? "node_modules/.vite-features" : undefined, plugins: [react()], resolve: { alias: { "@": resolve("src") } },
  server: { host: "127.0.0.1", port: features ? 5239 : 5237, strictPort: true, hmr: false },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const route of screens || features ? ["dashboard"] : ["landing", "dashboard"]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ colorScheme: theme, viewport: {width:1440,height:960}, reducedMotion: motion ? "no-preference" : "reduce" });
      await page.addInitScript(() => {
        window.started = [];
        document.addEventListener("animationstart", event => window.started.push(event.animationName));
      });
      page.on("pageerror", e => console.error(e.name, e.message.slice(0,100)));
      await page.clock.setFixedTime(new Date("2026-12-10T06:00:00Z"));
      await page.route("**/*", request => {
        const url = new URL(request.request().url());
        if (features && url.origin === "http://127.0.0.1:5239" && url.pathname.startsWith("/api/")) return features.featureApi(request,url);
        if (url.origin !== (features ? "http://127.0.0.1:5239" : "http://127.0.0.1:5237") || url.pathname.startsWith("/api/")) return request.abort();
        if (features && url.pathname === "/src/hooks/useBrokerSync.ts") return request.fulfill({contentType:"application/javascript",body:features.syncModule});
        if (url.pathname === "/src/contexts/AuthContext.tsx") return request.fulfill({
          contentType: "application/javascript",
          body: `const user = ${route === "dashboard" ? '{id:"local",email:"review@example.invalid"}' : "null"};
            export const AuthProvider = ({children}) => children;
            export const useAuth = () => ({ user, isAuthenticated: !!user, loading:false, isLoading:false });`,
        });
        if (url.pathname === "/src/hooks/usePortfolioSync.ts") return request.fulfill({
          contentType: "application/javascript",
          body: `const sync = {load:async()=>({status:"ready",snapshot:${JSON.stringify(features?.snapshot ?? {stocks:[],trades:[],watchlist:[],alerts:[],fnoTrades:[],executions:[]})}}),save:async()=>null};
            export const usePortfolioSync=()=>sync, displayNameKeyFor=()=>"review",
            loadDisplayNameFromServer=async()=>null, saveDisplayNameToServer=async()=>null;`,
        });
        return request.continue();
      });
      if (features) {
        await features.review(page,theme,baseline,motion,contrastRatios);
        await page.close();
        continue;
      }
      if (screens) {
        const base = "http://127.0.0.1:5237";
        const ids = { dashboard:"overview",portfolio:"holdings",trades:"trades",watchlist:"watchlist",
          journal:"journal",markets:"charts",ai:"ai" };
        for (const [name, suffix] of Object.entries(destinations)) {
          const canonical = "/dashboard" + suffix;
          const path = baseline ? canonical : "/" + name;
          await page.setViewportSize({width:1440,height:960});
          await page.goto(base + path + "?review=1#view");
          await page.waitForSelector(suffix ? ".zf-tab-panel" : ".zf-home", {timeout:30000});
          assert.equal(page.url(), base + canonical + "?review=1#view");
          if (!baseline) {
            await page.locator(".zf[data-screen=" + ids[name] + "]").waitFor();
            assert.equal(await page.locator(".zf-rail [aria-current=page]").count(), 1);
            if (name === "portfolio") {
              await page.reload();
              await page.locator(".zf[data-screen=holdings]").waitFor();
              await page.getByRole("button", {name:"Journal",exact:true}).click();
              await page.locator(".zf[data-screen=journal]").waitFor();
              await page.goBack();
              await page.locator(".zf[data-screen=holdings]").waitFor();
              await page.goForward();
              await page.locator(".zf[data-screen=journal]").waitFor();
              await page.goBack();
              await page.locator(".zf[data-screen=holdings]").waitFor();
            }
          }
          for (const [width,height] of [[1440,960],[768,1024],[390,844]]) {
            await page.setViewportSize({width,height});
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(motion ? 850 : 300);
            const id = [name,theme,width].join("-");
            console.log(id, await page.locator(".zf-h1").innerText());
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
            await page.screenshot({path:resolve(out,id+".png"),animations:"disabled"});
            if (baseline) continue;
            const overflow = await page.locator(".zf-stage, .zf-pstat-val, .ledger-listings, .ledger-chat").evaluateAll(
              nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className));
            assert.deepEqual(overflow, [], id);
            if (name === "portfolio") {
              const header = page.locator(".zf-section-header").filter({has: page.locator("#zf-positions-title")});
              assert.ok(await header.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
              await header.scrollIntoViewIfNeeded();
              await page.screenshot({path:resolve(out,"positions-"+theme+"-"+width+".png"),animations:"disabled"});
              await page.evaluate(() => {
                document.querySelector(".zf-stage").scrollTop = 0;
                window.scrollTo(0,0);
              });
            }
            if (name === "trades") {
              await page.getByRole("tab",{name:/F&O positions/}).click();
              await page.locator(".fno-toolbar").waitFor();
              await page.screenshot({path:resolve(out,"fno-"+theme+"-"+width+".png"),animations:"disabled"});
              const action = page.locator(".fno-add-btn").first();
              await action.click();
              const modal = page.getByRole("dialog").first();
              await modal.waitFor();
              const bounds = await modal.boundingBox();
              assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
              await page.keyboard.press("Escape");
              await modal.waitFor({state:"hidden"});
              await page.getByRole("tab",{name:/Equity trades/}).click();
            }
            if (name === "dashboard") {
              const trigger = page.getByRole("button",{name:"Search symbols"});
              await trigger.focus();
              await page.keyboard.press(theme === "dark" ? "Meta+k" : "Control+k");
              const input = page.getByRole("combobox",{name:"Search by name or ticker"});
              await input.waitFor({timeout:5000});
              assert.ok(await input.evaluate(n => n === document.activeElement));
              const box = await page.locator(".ledger-search-dialog").boundingBox();
              assert.ok(box.x >= 0 && box.y >= 0 && box.x+box.width <= width+1 && box.y+box.height <= height+1);
              await page.screenshot({path:resolve(out,"search-"+theme+"-"+width+".png"),animations:"disabled"});
              await page.keyboard.press("Escape");
              await page.locator(".ledger-search-dialog").waitFor({state:"hidden"});
              await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Search symbols",null,{timeout:3000});
            }
          }
        }
        await page.close();
        continue;
      }
      await page.goto("http://127.0.0.1:5237/" + (route === "dashboard" ? route : ""));
      await page.waitForSelector(route === "landing" ? ".zl" : ".zf .zf-card, .zf .zf-top", { timeout: 15000 });
      if (route === "landing") {
        const ratios = await page.evaluate(contrastRatios);
        console.log(theme, ratios);
        for (const [role,value] of Object.entries(ratios)) {
          assert.ok(value >= (["input","ring"].includes(role) ? 3 : 4.5), role + " contrast " + value);
        }
      }
      if (motion) await page.waitForTimeout(2100);
      const expected = route === "landing"
        ? ["zl-rise","zl-growth-draw","zl-appear","zl-emphasis","zl-float-in","zl-card-drift"]
        : ["ledger-arrive"];
      const events = await page.evaluate(() => window.started);
      for (const entry of expected) assert.equal(events.includes(entry),motion,entry);
      console.log("Motion checks", route, theme, motion);
      await page.keyboard.press("Tab");
      assert.ok(await page.evaluate(() => document.activeElement.matches(":focus-visible")));
      await page.keyboard.press("Shift+Tab");
      for (const [width,height] of [[1440,960],[768,1024],[390,844]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        const name = [route,theme,width].join("-");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.ok(await page.locator("html").evaluate((root,t) => root.classList.contains(t),theme));
        if (route === "landing") {
          const panel = await page.locator(".zl-hero-visual").boundingBox();
          const card = await page.locator(".zl-hud").boundingBox();
          const plot = await page.locator(".zl-growth-chart").boundingBox();
          assert.ok(card.x >= panel.x && card.x + card.width <= panel.x + panel.width);
          assert.ok(plot.x >= 0 && plot.x + plot.width <= width);
          const footer = await page.locator(".zl-allocation").boundingBox();
          assert.ok(card.y + card.height <= plot.y + 4 && plot.y + plot.height <= footer.y + 1);
          assert.ok(panel.y + panel.height <= height, "First viewport " + name + " " + (panel.y + panel.height));
        }
        if (route === "dashboard") {
          const geometry = await page.evaluate(statusGeometry);
          console.log(name, JSON.stringify(geometry));
          assert.equal(geometry.clipped, 0);
          assert.ok(geometry.sessionVisible);
          for (const status of [geometry.normal, geometry.extended]) {
            assert.ok(status.fits && status.inset >= 8);
          }
        }
        console.log(name);
        await page.screenshot({path:resolve(out,name+".png"), animations:"disabled"});
        if (route === "dashboard" && width === 1440) {
          await page.getByRole("button",{name:"Collapse sidebar"}).click({timeout:4000});
          await page.getByRole("button",{name:"Expand sidebar"}).click({timeout:4000});
        }
      }
      if (route === "dashboard") {
        await page.getByRole("button",{name:"Open menu"}).click({timeout:4000});
        await page.getByRole("dialog").first().waitFor({timeout:4000});
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").first().waitFor({state:"hidden",timeout:4000});
        await page.getByRole("button", { name: /add trade/i }).first().click({timeout:5000});
        const dialog = page.getByRole("dialog").first();
        await dialog.waitFor({timeout:5000});
        const action = await dialog.locator('button[type="submit"]').evaluate(button => {
          const style = getComputedStyle(button);
          const root = getComputedStyle(document.documentElement);
          const probe = document.createElement("span");
          probe.style.color = "hsl(" + root.getPropertyValue("--primary-foreground") + ")";
          document.body.append(probe);
          const matches = style.color === getComputedStyle(probe).color;
          probe.remove();
          return matches;
        });
        assert.ok(action, "Dialog action must use the primary foreground");
        const bounds = await dialog.boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391);
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 845);
        await page.screenshot({path:resolve(out,"dialog-"+theme+"-390.png"),animations:"disabled"});
        await page.keyboard.press("Escape");
      }
      if (route === "landing") {
        const opposite = theme === "dark" ? "light" : "dark";
        await page.getByRole("button", {name:"Toggle theme"}).first().click({timeout:5000});
        await page.waitForFunction(t => document.documentElement.classList.contains(t)
          && document.querySelector('meta[name="theme-color"][media="all"]')?.dataset.scheme === t,
          opposite, { timeout:5000 });
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
