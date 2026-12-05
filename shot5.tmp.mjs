import puppeteer from "puppeteer-core";
const exe = process.env.HOME + "/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const browser = await puppeteer.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
page.on("pageerror", e => console.log("pageerror:", e.message));
page.on("console", m => { if (m.type()==="error") console.log("err:", m.text().slice(0,200)); });
const base = process.argv[2] || "http://127.0.0.1:4399";
await page.goto(base + "/", { waitUntil: "networkidle0", timeout: 90000 });
await new Promise(r=>setTimeout(r,2000));
const st = (t) => page.evaluate(t => ({ t, href: document.getElementById("currentTheme")?.getAttribute("href"), mode: document.documentElement.dataset.theme, cfg: localStorage.getItem("config:theme"), cm: localStorage.getItem("colorMode") , bg: getComputedStyle(document.documentElement).getPropertyValue("--bg-color") }), t);
console.log(await st("start"));
const trig = await page.evaluate(() => { const b=[...document.querySelectorAll("button[aria-label]")].find(b=>/theme/i.test(b.getAttribute("aria-label"))); b?.click(); return b?.getAttribute("aria-label"); });
console.log("trigger", trig);
await new Promise(r=>setTimeout(r,800));
const opts = await page.evaluate(() => { const pop=[...document.querySelectorAll("[role=dialog], .popover")].pop(); return pop ? [...pop.querySelectorAll("button, [role=radio], [role=option], [role=menuitemradio]")].map(e=>e.tagName+"|"+e.getAttribute("role")+"|"+(e.getAttribute("aria-label")||e.textContent.trim()).slice(0,30)) : "no popover"; });
console.log(opts);
for (const name of ["Light","Dark","System"]) {
  await page.evaluate(n => { const pop=[...document.querySelectorAll("[role=dialog], .popover")].pop(); [...pop.querySelectorAll("button, [role=radio]")].find(b=>b.textContent.trim()===n)?.click(); }, name);
  await new Promise(r=>setTimeout(r,600)); console.log(await st(name));
}
for (const name of ["Dracula","Amoled"]) {
  await page.evaluate(n => { const pop=[...document.querySelectorAll("[role=dialog], .popover")].pop(); const el=[...pop.querySelectorAll("[aria-label]")].find(b=>b.getAttribute("aria-label").startsWith(n)); el?.click(); }, name);
  await new Promise(r=>setTimeout(r,600)); console.log(await st(name));
}
await browser.close();
