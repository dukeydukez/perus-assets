/**
 * Perus Inflation Explained Video Generator
 * Animated bar chart showing buying power shrinking over time.
 * Spring physics for text, smooth easing for bar growth.
 * No sound.
 *
 * Usage: node generate-inflation-video.js
 * Requires: puppeteer, ffmpeg
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE = __dirname;
const FRAMES_DIR = path.join(BASE, 'video-frames');
const VIDEO_OUT = path.join(BASE, 'videos');
const FPS = 30;

function spring(t, damping = 0.45, frequency = 12) {
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  return 1 - Math.exp(-damping * frequency * t) *
    Math.cos(frequency * Math.sqrt(1 - damping * damping) * t);
}

// Smooth ease-out for bar animation
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function buildHTML() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080">
<title>Inflation Explained</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:1080px;height:1350px;overflow:hidden;font-family:'Inter',sans-serif;background:#1E1B4B;color:#F8F7FF;position:relative}
  body::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 70% 70%,rgba(212,0,106,0.18) 0%,transparent 50%),radial-gradient(ellipse at 30% 30%,rgba(59,130,246,0.14) 0%,transparent 50%),radial-gradient(ellipse at 50% 100%,rgba(196,181,253,0.08) 0%,transparent 40%);z-index:1}
  body::after{content:'';position:absolute;inset:0;opacity:0.03;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");background-size:256px;z-index:2}
  .accent-line{position:absolute;top:0;left:0;width:100%;height:4px;background:linear-gradient(90deg,#3B82F6,#D4006A);z-index:10}
  .content{position:relative;z-index:5;width:100%;height:100%;display:flex;flex-direction:column;padding:64px 80px 56px}
  .top-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
  .brand-name{font-weight:600;font-size:20px;color:#F8F7FF;letter-spacing:0.5px}
  .series-tag{font-size:13px;font-weight:500;color:#94A3B8;text-transform:uppercase;letter-spacing:2px}
  .divider{width:100%;height:1px;background:rgba(148,163,184,0.08);margin-bottom:48px}
  .main{flex:1;display:flex;flex-direction:column;justify-content:center}
  .eyebrow{font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:3px;color:#D4006A;margin-bottom:24px;opacity:0}
  .headline{font-family:'DM Serif Display',serif;font-size:60px;line-height:1.1;color:#F8F7FF;margin-bottom:48px;opacity:0}
  .headline em{font-style:italic;color:#D4006A}
  .chart-section{margin-bottom:48px}
  .chart-label{font-size:15px;font-weight:500;color:#94A3B8;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:28px;opacity:0}
  .chart-rows{display:flex;flex-direction:column;gap:28px}
  .chart-row{display:flex;align-items:center;gap:24px;opacity:0}
  .chart-row-label{width:120px;flex-shrink:0;text-align:right}
  .year{font-size:16px;font-weight:500;color:#94A3B8}
  .bar-container{flex:1;height:64px;background:rgba(30,27,75,0.4);border-radius:8px;overflow:visible;position:relative}
  .bar{height:100%;border-radius:8px;display:flex;align-items:center;justify-content:flex-end;padding-right:24px;position:relative;width:0%}
  .row-today .bar{background:linear-gradient(90deg,#3B82F6,#6366F1)}
  .row-10yr .bar{background:linear-gradient(90deg,rgba(59,130,246,0.6),rgba(212,0,106,0.5))}
  .row-20yr .bar{background:linear-gradient(90deg,rgba(212,0,106,0.5),rgba(212,0,106,0.7))}
  .bar-value{font-size:28px;font-weight:700;color:#F8F7FF;opacity:0}
  .bar-subtext{font-size:14px;font-weight:400;color:rgba(248,247,255,0.5);margin-left:8px;opacity:0}
  .lost-marker{position:absolute;right:-80px;top:50%;transform:translateY(-50%);font-size:15px;font-weight:600;color:#D4006A;white-space:nowrap;opacity:0}
  .insight-box{background:rgba(212,0,106,0.08);border:1px solid rgba(212,0,106,0.2);border-radius:12px;padding:28px 36px;margin-bottom:32px;opacity:0}
  .insight-box p{font-size:24px;font-weight:500;color:#F8F7FF;text-align:center;line-height:1.4}
  .closing{font-size:18px;color:#94A3B8;text-align:center;font-weight:400;opacity:0}
  .bottom-bar{display:flex;justify-content:space-between;align-items:center;padding-top:40px;border-top:1px solid rgba(148,163,184,0.08);opacity:0}
  .tagline{font-size:15px;font-weight:400;color:#6B7280;letter-spacing:0.5px}
</style></head><body>
  <div class="accent-line"></div>
  <div class="content">
    <div class="top-bar">
      <span class="brand-name">PERUS.CA</span>
      <div class="series-tag">Financial Literacy</div>
    </div>
    <div class="divider"></div>
    <div class="main">
      <div class="eyebrow" id="eyebrow">Money Basics</div>
      <h1 class="headline" id="headline">Inflation: the silent <em>killer.</em></h1>
      <div class="chart-section">
        <div class="chart-label" id="chart-label">What $100 buys you over time</div>
        <div class="chart-rows">
          <div class="chart-row row-today" id="row-0">
            <div class="chart-row-label"><span class="year">Today</span></div>
            <div class="bar-container">
              <div class="bar" id="bar-0"><span class="bar-value" id="val-0">$100</span></div>
            </div>
          </div>
          <div class="chart-row row-10yr" id="row-1">
            <div class="chart-row-label"><span class="year">In 10 years</span></div>
            <div class="bar-container">
              <div class="bar" id="bar-1"><span class="bar-value" id="val-1">$74</span><span class="bar-subtext" id="sub-1">buying power</span></div>
              <span class="lost-marker" id="lost-1">-26%</span>
            </div>
          </div>
          <div class="chart-row row-20yr" id="row-2">
            <div class="chart-row-label"><span class="year">In 20 years</span></div>
            <div class="bar-container">
              <div class="bar" id="bar-2"><span class="bar-value" id="val-2">$55</span><span class="bar-subtext" id="sub-2">buying power</span></div>
              <span class="lost-marker" id="lost-2">-45%</span>
            </div>
          </div>
        </div>
      </div>
      <div class="insight-box" id="insight"><p>If your money isn't growing, it's shrinking.</p></div>
      <p class="closing" id="closing">This is why investing matters.</p>
    </div>
    <div class="bottom-bar" id="footer"><span class="tagline">Invest with your peers.</span></div>
  </div>
</body></html>`;
}

async function captureFrame(page, frameNum) {
  const p = path.join(FRAMES_DIR, `frame_${String(frameNum).padStart(5, '0')}.png`);
  await page.screenshot({ path: p, type: 'png' });
}

async function captureFrames(page, count, fc) {
  for (let i = 0; i < count; i++) { await captureFrame(page, fc.val); fc.val++; }
}

async function animateSpring(page, selector, durationFrames, fc, opts = {}) {
  const { fromScale = 0, toScale = 1, fromY = 40, toY = 0, damping = 0.45, frequency = 12 } = opts;
  for (let f = 0; f <= durationFrames; f++) {
    const t = f / durationFrames;
    const s = spring(t, damping, frequency);
    const scale = fromScale + (toScale - fromScale) * s;
    const y = fromY + (toY - fromY) * s;
    const opacity = Math.min(1, s * 2.5);
    await page.evaluate((sel, sc, yy, op) => {
      const el = document.querySelector(sel);
      el.style.transform = `scale(${sc}) translateY(${yy}px)`;
      el.style.opacity = op;
    }, selector, scale, y, opacity);
    await captureFrame(page, fc.val); fc.val++;
  }
}

/** Animate a bar growing from 0% to targetWidth% with easing */
async function animateBar(page, barId, targetWidth, durationFrames, fc) {
  for (let f = 0; f <= durationFrames; f++) {
    const t = f / durationFrames;
    const progress = easeOutCubic(t);
    const width = targetWidth * progress;
    await page.evaluate((id, w) => {
      document.getElementById(id).style.width = w + '%';
    }, barId, width);
    await captureFrame(page, fc.val); fc.val++;
  }
}

/** Fade + slide an element in */
async function fadeIn(page, selector, durationFrames, fc) {
  for (let f = 0; f <= durationFrames; f++) {
    const t = f / durationFrames;
    const ease = easeOutCubic(t);
    await page.evaluate((sel, op, y) => {
      const el = document.querySelector(sel);
      el.style.opacity = op;
      el.style.transform = `translateY(${y}px)`;
    }, selector, ease, (1 - ease) * 12);
    await captureFrame(page, fc.val); fc.val++;
  }
}

function msToFrames(ms) { return Math.max(1, Math.round((ms / 1000) * FPS)); }

(async () => {
  if (fs.existsSync(FRAMES_DIR)) fs.rmSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(VIDEO_OUT, { recursive: true });

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350 });
  await page.setContent(buildHTML(), { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await new Promise(r => setTimeout(r, 2000));

  const fc = { val: 0 };

  // 1. Initial hold
  console.log('Initial hold...');
  await captureFrames(page, msToFrames(800), fc);

  // 2. Eyebrow fade in
  console.log('  Eyebrow...');
  await fadeIn(page, '#eyebrow', msToFrames(400), fc);
  await captureFrames(page, msToFrames(300), fc);

  // 3. Headline bounces in
  console.log('  Headline bounce...');
  await animateSpring(page, '#headline', msToFrames(800), fc, {
    fromScale: 0, toScale: 1, fromY: 50, toY: 0, damping: 0.4, frequency: 11,
  });
  await captureFrames(page, msToFrames(600), fc);

  // 4. Chart label fades in
  console.log('  Chart label...');
  await fadeIn(page, '#chart-label', msToFrames(400), fc);
  await captureFrames(page, msToFrames(300), fc);

  // 5. Bar rows: show row, then animate bar growth
  const bars = [
    { rowId: '#row-0', barId: 'bar-0', width: 100, valId: '#val-0' },
    { rowId: '#row-1', barId: 'bar-1', width: 74,  valId: '#val-1', subId: '#sub-1', lostId: '#lost-1' },
    { rowId: '#row-2', barId: 'bar-2', width: 55,  valId: '#val-2', subId: '#sub-2', lostId: '#lost-2' },
  ];

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    console.log(`  Bar ${i}: ${bar.width}%...`);

    // Show the row (label + container)
    await fadeIn(page, bar.rowId, msToFrames(300), fc);

    // Animate bar growing
    await animateBar(page, bar.barId, bar.width, msToFrames(800), fc);

    // Pop in the value
    await page.evaluate((sel) => {
      document.querySelector(sel).style.opacity = 1;
    }, bar.valId);
    await captureFrames(page, msToFrames(100), fc);

    // Show subtext and lost marker for shrunk bars
    if (bar.subId) {
      await page.evaluate((sel) => {
        document.querySelector(sel).style.opacity = 1;
      }, bar.subId);
      await captureFrames(page, msToFrames(100), fc);
    }

    if (bar.lostId) {
      // Lost marker bounces in
      await animateSpring(page, bar.lostId, msToFrames(500), fc, {
        fromScale: 0, toScale: 1, fromY: 0, toY: 0, damping: 0.35, frequency: 14,
      });
    }

    await captureFrames(page, msToFrames(400), fc);
  }

  // Hold on chart
  await captureFrames(page, msToFrames(800), fc);

  // 6. Insight box bounces in
  console.log('  Insight box bounce...');
  await animateSpring(page, '#insight', msToFrames(700), fc, {
    fromScale: 0.3, toScale: 1, fromY: 25, toY: 0, damping: 0.4, frequency: 11,
  });
  await captureFrames(page, msToFrames(800), fc);

  // 7. Closing text
  console.log('  Closing...');
  await fadeIn(page, '#closing', msToFrames(500), fc);
  await captureFrames(page, msToFrames(600), fc);

  // 8. Footer
  console.log('  Footer...');
  await fadeIn(page, '#footer', msToFrames(400), fc);

  // 9. Final hold
  console.log('  Final hold...');
  await captureFrames(page, msToFrames(2500), fc);

  await browser.close();

  const totalFrames = fc.val;
  const duration = (totalFrames / FPS).toFixed(1);
  console.log(`\nCaptured ${totalFrames} frames (${duration}s at ${FPS}fps)`);

  console.log('\nAssembling video...');
  const outputFile = path.join(VIDEO_OUT, 'fin-inflation-explained.mp4');

  try {
    execSync([
      'ffmpeg -y',
      `-framerate ${FPS}`,
      `-i "${path.join(FRAMES_DIR, 'frame_%05d.png')}"`,
      '-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p',
      '-vf "pad=ceil(iw/2)*2:ceil(ih/2)*2"',
      `"${outputFile}"`,
    ].join(' '), { stdio: 'inherit' });

    console.log(`\n✓ Video saved: ${outputFile}`);
    console.log(`  Duration: ${duration}s`);
    console.log(`  Resolution: 1080x1350`);

    fs.rmSync(FRAMES_DIR, { recursive: true });
    console.log('  Temp files cleaned up.');
  } catch (err) {
    console.error('ffmpeg failed:', err.message);
  }
})();
