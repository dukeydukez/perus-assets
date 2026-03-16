/**
 * Perus Puppet Ads v2
 * Text TOP, puppets BOTTOM (no overlap). Perus brand fonts: Inter + DM Serif Display.
 * 1080x1350 (4:5 Instagram)
 *
 * Usage: node generate-puppet-ads-v2.js
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const BASE = __dirname;
const OUT = path.join(BASE, 'output');
const HTML_OUT = path.join(OUT, 'html');

[OUT, HTML_OUT].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

// Puppet image (background removed) as base64
const puppetImg = fs.readFileSync(path.join(OUT, 'puppet-group-nobg.png')).toString('base64');

const GRAIN = `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">`;

// ════════════════════════════════════════════════════════════════
// AD CONFIGURATIONS
// ════════════════════════════════════════════════════════════════

const ads = [
  {
    id: 'puppet-v2-01-invest-together',
    label: 'Perus',
    heroLine1: 'Invest',
    heroLine2: 'Together.',
    sub: 'Real estate was never meant to be a solo game.',
    pill: 'Join Us',
  },
  {
    id: 'puppet-v2-02-build-wealth',
    label: 'The Movement',
    heroLine1: 'Build Wealth',
    heroLine2: 'With Us.',
    sub: 'Start with $500. Grow with your community.',
    pill: 'Pre-Launch',
  },
  {
    id: 'puppet-v2-03-your-crew',
    label: 'Perus Now',
    heroLine1: 'Your Crew.',
    heroLine2: 'Your Wealth.',
    sub: 'Collective real estate investing for everyday Canadians.',
    pill: 'Join Us',
  },
  {
    id: 'puppet-v2-04-real-estate-squad',
    label: 'By Us. For Us.',
    heroLine1: 'Real Estate',
    heroLine2: 'Squad.',
    sub: 'Pool together. Own together. Grow together.',
    pill: 'The Model',
  },
  {
    id: 'puppet-v2-05-better-together',
    label: 'Perus Together',
    heroLine1: 'Better',
    heroLine2: 'Together.',
    sub: "We don't build wealth alone anymore.",
    pill: 'Manifesto',
  },
];

// ════════════════════════════════════════════════════════════════
// HTML BUILDER — text top, image bottom, clean separation
// ════════════════════════════════════════════════════════════════

function buildHTML(ad) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=1080">
<title>Perus Puppet Ad — ${ad.id}</title>
${FONTS}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    width: 1080px; height: 1350px; overflow: hidden;
    font-family: 'Inter', sans-serif;
    background: #0F172A; position: relative;
  }

  /* ── Background atmosphere ── */
  .atmosphere {
    position: absolute; inset: 0;
    background:
      radial-gradient(ellipse 80% 50% at 50% 30%, rgba(15,23,42,1) 0%, transparent 70%),
      radial-gradient(ellipse 60% 40% at 50% 80%, rgba(212,0,106,0.05) 0%, transparent 60%),
      linear-gradient(180deg, #0F172A 0%, #070B14 100%);
    z-index: 1;
  }

  .grain {
    position: absolute; inset: 0; opacity: 0.03;
    background-image: ${GRAIN}; background-size: 128px;
    pointer-events: none; z-index: 50;
  }

  .accent-top {
    position: absolute; top: 0; left: 0; right: 0; height: 3px;
    background: linear-gradient(90deg, #D4006A 0%, #3B82F6 50%, transparent 80%);
    z-index: 20;
  }

  /* ── TOP SECTION: Text content ── */
  .text-section {
    position: relative; z-index: 10;
    padding: 64px 80px 0;
    height: 680px;
    display: flex; flex-direction: column;
  }

  .top-bar {
    display: flex; align-items: center; justify-content: space-between;
    margin-bottom: 20px;
  }
  .brand-mark {
    font-family: 'Inter', sans-serif;
    font-weight: 600; font-size: 17px; letter-spacing: 0.12em;
    text-transform: uppercase; color: rgba(248,247,255,0.5);
  }
  .pill {
    font-family: 'Inter', sans-serif;
    font-weight: 600; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase;
    color: #D4006A; padding: 7px 18px; border: 1.5px solid rgba(212,0,106,0.35);
    border-radius: 100px;
  }

  .rule {
    width: 100%; height: 1px;
    background: linear-gradient(90deg, rgba(148,163,184,0.12) 0%, rgba(148,163,184,0.02) 100%);
    margin-bottom: 28px;
  }

  /* Label above headline */
  .label {
    font-family: 'Inter', sans-serif;
    font-weight: 600; font-size: 14px; letter-spacing: 0.22em;
    text-transform: uppercase; color: #D4006A; margin-bottom: 12px;
  }

  /* Hero headline — DM Serif Display */
  .hero {
    display: flex; flex-direction: column; gap: 0;
  }
  .hero-line {
    font-family: 'DM Serif Display', serif;
    font-weight: 400; line-height: 0.92;
    letter-spacing: -0.02em;
  }
  .hero-line.l1 {
    font-size: 128px; color: #F8F7FF;
  }
  .hero-line.l2 {
    font-size: 128px; color: #D4006A;
  }

  /* Subtext */
  .sub {
    font-family: 'Inter', sans-serif;
    font-weight: 400; font-size: 20px; color: rgba(148,163,184,0.7);
    margin-top: 28px; max-width: 480px; line-height: 1.55;
  }

  /* CTA */
  .cta-row { display: flex; align-items: center; gap: 24px; margin-top: 28px; }
  .cta-btn {
    font-family: 'Inter', sans-serif;
    display: inline-flex; align-items: center; justify-content: center;
    padding: 16px 40px; background: #D4006A; border-radius: 100px;
    font-weight: 600; font-size: 13px; letter-spacing: 0.12em;
    text-transform: uppercase; color: #FFFFFF;
  }
  .cta-url {
    font-family: 'Inter', sans-serif;
    font-weight: 500; font-size: 14px; letter-spacing: 0.08em; color: rgba(59,130,246,0.7);
  }

  /* ── BOTTOM SECTION: Puppet image (transparent bg cutout) ── */
  .image-section {
    position: absolute; bottom: 40px; left: 0; right: 0;
    height: 780px; z-index: 5;
    display: flex; align-items: flex-end; justify-content: center;
  }

  .puppet-img {
    width: 115%; max-height: 100%;
    object-fit: contain; object-position: center bottom;
  }

  /* Subtle warm glow behind puppets */
  .puppet-glow {
    position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
    width: 900px; height: 500px;
    background:
      radial-gradient(ellipse 80% 70% at 50% 70%, rgba(212,0,106,0.08) 0%, transparent 50%),
      radial-gradient(ellipse 60% 50% at 50% 80%, rgba(139,92,246,0.05) 0%, transparent 50%);
    z-index: 4;
  }

  /* Bottom bar over image */
  .bottom-bar {
    position: absolute; bottom: 0; left: 0; right: 0;
    display: flex; align-items: center; justify-content: space-between;
    padding: 20px 80px 28px; z-index: 15;
    background: linear-gradient(to top, rgba(7,11,20,0.85) 0%, transparent 100%);
  }
  .tagline {
    font-family: 'Inter', sans-serif;
    font-weight: 400; font-size: 11px; letter-spacing: 0.16em;
    text-transform: uppercase; color: rgba(148,163,184,0.4);
  }
  .handle {
    font-family: 'Inter', sans-serif;
    font-weight: 400; font-size: 11px; letter-spacing: 0.1em; color: rgba(148,163,184,0.3);
  }

</style>
</head>
<body>
  <div class="atmosphere"></div>
  <div class="grain"></div>
  <div class="accent-top"></div>

  <!-- TEXT: Top half -->
  <div class="text-section">
    <div class="top-bar">
      <span class="brand-mark">Perus</span>
      <div class="pill">${ad.pill}</div>
    </div>
    <div class="rule"></div>
    <div class="label">${ad.label}</div>
    <div class="hero">
      <span class="hero-line l1">${ad.heroLine1}</span>
      <span class="hero-line l2">${ad.heroLine2}</span>
    </div>
    <p class="sub">${ad.sub}</p>
    <div class="cta-row">
      <div class="cta-btn">Sign Up Now</div>
      <span class="cta-url">perus.ca</span>
    </div>
  </div>

  <!-- IMAGE: Bottom half — puppets fully visible -->
  <div class="image-section">
    <div class="puppet-glow"></div>
    <img class="puppet-img" src="data:image/png;base64,${puppetImg}" />
  </div>

  <div class="bottom-bar">
    <span class="tagline">Invest with your peers.</span>
    <span class="handle">@perus.now</span>
  </div>
</body>
</html>`;
}

// ════════════════════════════════════════════════════════════════
// GENERATE
// ════════════════════════════════════════════════════════════════

async function generate() {
  console.log('Generating 5 Perus puppet ads v2 (text top, image bottom)...\n');

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  for (const ad of ads) {
    const html = buildHTML(ad);
    const htmlPath = path.join(HTML_OUT, `${ad.id}.html`);
    fs.writeFileSync(htmlPath, html);

    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 2 });
    await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));

    const pngPath = path.join(OUT, `${ad.id}.png`);
    await page.screenshot({ path: pngPath, type: 'png' });
    await page.close();
    console.log(`  ✓ ${ad.id}.png`);
  }

  await browser.close();
  console.log('\nDone. 5 puppet ads v2 saved to output/');
}

generate().catch(console.error);
