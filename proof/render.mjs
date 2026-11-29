// Renders proof/index.html frame by frame in headless Chromium and encodes a vertical MP4.
// Usage: node proof/render.mjs [outFile] [fps] [maxSeconds]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.resolve(process.argv[2] ?? "out/proof.mp4");
const fps = Number(process.argv[3] ?? 30);
const maxSeconds = process.argv[4] ? Number(process.argv[4]) : Infinity;
const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2" };

const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const framesDir = fs.mkdtempSync(path.join(path.dirname(out), "frames-"));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto(`http://127.0.0.1:${port}/proof/index.html`);
  await page.waitForFunction(() => window.sceneReady === true, null, { timeout: 60000 });
  const duration = Math.min(maxSeconds, await page.evaluate(async () => (await import("./scene.js")).DURATION));
  // STILLS="1,4.5,8" renders single PNG frames at those times instead of a video.
  if (process.env.STILLS) {
    for (const t of process.env.STILLS.split(",").map(Number)) {
      await page.evaluate((x) => window.renderAt(x), t);
      await page.locator("#stage").screenshot({ path: out.replace(/\.mp4$/, "") + `-t${t}.png` });
    }
    process.exitCode = 0;
  }
  const total = process.env.STILLS ? 0 : Math.round(duration * fps);
  const stage = page.locator("#stage");
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate((t) => window.renderAt(t), i / fps);
    await stage.screenshot({ path: path.join(framesDir, `f${String(i).padStart(5, "0")}.png`) });
    if (i % 30 === 0) console.log(`frame ${i}/${total} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
} finally {
  await browser.close();
  server.close();
}
if (!process.env.STILLS) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(framesDir, "f%05d.png"),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", out], { stdio: "inherit" });
fs.rmSync(framesDir, { recursive: true, force: true });
console.log("wrote", out);
