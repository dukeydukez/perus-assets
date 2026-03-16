/**
 * Perus Group Chat Video Generator
 * Animates the "funny-group-chat" ad as a video with messages
 * appearing one-by-one with typing indicators and sound effects.
 *
 * Usage: node generate-chat-video.js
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
const SAMPLE_RATE = 44100;

// ─── Chat Messages ────────────────────────────────────────────────

const MESSAGES = [
  { side: 'left',  text: 'Bro I want to invest in real estate but I only have like $500' },
  { side: 'right', text: 'Say less. Have you heard of Perus?' },
  { side: 'left',  text: 'Wait you can invest in actual property for $500??' },
  { side: 'right', text: 'With your whole friend group. Together.' },
  { side: 'left',  text: 'Send the link rn.' },
];

// Timing
const INITIAL_HOLD_MS = 1200;     // show empty chat first
const TYPING_INDICATOR_MS = 1400; // show "..." typing bubbles
const MESSAGE_APPEAR_MS = 100;    // message pop-in
const BETWEEN_MSG_MS = 600;       // pause after message appears
const FINAL_HOLD_MS = 3000;       // hold on complete chat
const FOOTER_REVEAL_MS = 800;     // footer fade in time

// ─── Audio ────────────────────────────────────────────────────────

const audioEvents = [];

function addAudioEvent(type, timeMs) {
  audioEvents.push({ type, timeMs });
}

/** iMessage-style send/receive sound */
function synthMessageReceive(volume = 0.3) {
  const dur = 0.12;
  const samples = Math.floor(dur * SAMPLE_RATE);
  const buf = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 30) * Math.min(1, t * 500);
    // Two-tone pop (like iMessage receive)
    const tone1 = Math.sin(2 * Math.PI * 1046 * t) * 0.5; // C6
    const tone2 = Math.sin(2 * Math.PI * 1318 * t) * 0.3; // E6
    buf[i] = (tone1 + tone2) * env * volume;
  }
  return buf;
}

function synthMessageSend(volume = 0.25) {
  const dur = 0.1;
  const samples = Math.floor(dur * SAMPLE_RATE);
  const buf = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 35) * Math.min(1, t * 600);
    // Slightly different pitch for sent messages
    const tone1 = Math.sin(2 * Math.PI * 880 * t) * 0.4;  // A5
    const tone2 = Math.sin(2 * Math.PI * 1174 * t) * 0.35; // D6
    buf[i] = (tone1 + tone2) * env * volume;
  }
  return buf;
}

/** Subtle typing indicator tick */
function synthTypingTick(volume = 0.08) {
  const dur = 0.03;
  const samples = Math.floor(dur * SAMPLE_RATE);
  const buf = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 150);
    buf[i] = (Math.random() * 2 - 1) * 0.3 * env * volume;
  }
  return buf;
}

/** Footer reveal warm tone */
function synthFooterReveal(volume = 0.15) {
  const dur = 0.5;
  const samples = Math.floor(dur * SAMPLE_RATE);
  const buf = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 4) * Math.min(1, t * 60);
    const c = Math.sin(2 * Math.PI * 523 * t) * 0.3;
    const e = Math.sin(2 * Math.PI * 659 * t) * 0.25;
    const g = Math.sin(2 * Math.PI * 784 * t) * 0.2;
    buf[i] = (c + e + g) * env * volume;
  }
  return buf;
}

function generateAudioTrack(totalDurationSec, outputPath) {
  const totalSamples = Math.ceil(totalDurationSec * SAMPLE_RATE);
  const mixBuffer = new Float32Array(totalSamples);

  for (const event of audioEvents) {
    const startSample = Math.floor((event.timeMs / 1000) * SAMPLE_RATE);
    let soundBuf;
    switch (event.type) {
      case 'receive': soundBuf = synthMessageReceive(); break;
      case 'send': soundBuf = synthMessageSend(); break;
      case 'tick': soundBuf = synthTypingTick(); break;
      case 'footer': soundBuf = synthFooterReveal(); break;
      default: continue;
    }
    for (let i = 0; i < soundBuf.length; i++) {
      const idx = startSample + i;
      if (idx < totalSamples) mixBuffer[idx] += soundBuf[i];
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    mixBuffer[i] = Math.tanh(mixBuffer[i]);
  }

  writeWav(outputPath, mixBuffer, SAMPLE_RATE);
  console.log(`  Audio: ${audioEvents.length} sound events, ${totalDurationSec.toFixed(1)}s`);
}

function writeWav(filePath, samples, sampleRate) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = samples.length * (bitsPerSample / 8);
  const fileSize = 44 + dataSize;
  const buffer = Buffer.alloc(fileSize);
  let offset = 0;
  buffer.write('RIFF', offset); offset += 4;
  buffer.writeUInt32LE(fileSize - 8, offset); offset += 4;
  buffer.write('WAVE', offset); offset += 4;
  buffer.write('fmt ', offset); offset += 4;
  buffer.writeUInt32LE(16, offset); offset += 4;
  buffer.writeUInt16LE(1, offset); offset += 2;
  buffer.writeUInt16LE(numChannels, offset); offset += 2;
  buffer.writeUInt32LE(sampleRate, offset); offset += 4;
  buffer.writeUInt32LE(byteRate, offset); offset += 4;
  buffer.writeUInt16LE(blockAlign, offset); offset += 2;
  buffer.writeUInt16LE(bitsPerSample, offset); offset += 2;
  buffer.write('data', offset); offset += 4;
  buffer.writeUInt32LE(dataSize, offset); offset += 4;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), offset);
    offset += 2;
  }
  fs.writeFileSync(filePath, buffer);
}

// ─── HTML Template ────────────────────────────────────────────────

function buildHTML() {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;font-family:'Inter',sans-serif;background:#0F172A;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse 50% 50% at 50% 80%, rgba(59,130,246,0.1) 0%, transparent 70%)}
.grain{position:absolute;inset:0;opacity:0.02;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");background-size:128px 128px;pointer-events:none;z-index:1}
.al{position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#3B82F6,#D4006A,transparent 80%);z-index:10}
.c{position:relative;z-index:5;width:100%;height:100%;display:flex;flex-direction:column;padding:64px 80px 56px}
.tb{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}
.bn{font-weight:600;font-size:20px;color:#F8F7FF;letter-spacing:0.04em}
.tag{font-size:11px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:#3B82F6;padding:8px 16px;border:1px solid rgba(59,130,246,0.3);border-radius:100px}
.dv{width:100%;height:1px;background:linear-gradient(90deg,rgba(148,163,184,0.08),transparent);margin-bottom:48px}
.mn{flex:1;display:flex;flex-direction:column;justify-content:center}
.bb{padding-top:40px;border-top:1px solid rgba(148,163,184,0.08);display:flex;align-items:center;justify-content:space-between;opacity:0;transition:opacity 0.5s ease}
.bb.visible{opacity:1}
.tl{font-size:12px;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;color:rgba(148,163,184,0.7)}
.sc{font-size:13px;font-weight:500;color:#F8F7FF}

.chat-area{flex:1;display:flex;flex-direction:column;justify-content:center;gap:20px;max-width:640px}
.chat-label{font-size:14px;font-weight:600;letter-spacing:0.2em;text-transform:uppercase;color:#3B82F6;margin-bottom:12px}
.messages{display:flex;flex-direction:column;gap:16px}

.msg{max-width:80%;padding:18px 24px;opacity:0;transform:translateY(12px) scale(0.95);transition:all 0.3s cubic-bezier(0.34,1.56,0.64,1)}
.msg.visible{opacity:1;transform:translateY(0) scale(1)}
.msg.left{align-self:flex-start;background:rgba(59,130,246,0.12);border-radius:20px 20px 20px 4px}
.msg.right{align-self:flex-end;background:rgba(212,0,106,0.15);border-radius:20px 20px 4px 20px}
.msg.short{max-width:50%}
.msg p{font-size:18px;color:#F8F7FF;line-height:1.5}

/* Typing indicator */
.typing{align-self:flex-start;padding:16px 24px;border-radius:20px 20px 20px 4px;background:rgba(59,130,246,0.08);display:none}
.typing.right-side{align-self:flex-end;border-radius:20px 20px 4px 20px;background:rgba(212,0,106,0.08)}
.typing.visible{display:flex}
.typing-dots{display:flex;gap:6px;align-items:center}
.typing-dot{width:8px;height:8px;border-radius:50%;background:rgba(148,163,184,0.5)}
.typing-dot.d1{animation:bounce 1.2s infinite 0s}
.typing-dot.d2{animation:bounce 1.2s infinite 0.2s}
.typing-dot.d3{animation:bounce 1.2s infinite 0.4s}
@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-6px)}}
</style></head><body>
<div class="bg"></div><div class="grain"></div><div class="al"></div>
<div class="c">
  <div class="tb"><span class="bn">PERUS.CA</span><div class="tag">Mood</div></div>
  <div class="dv"></div>
  <div class="mn">
    <div class="chat-area">
      <p class="chat-label">The group chat, probably</p>
      <div class="messages" id="messages">
        <div class="msg left" id="msg-0"><p>"Bro I want to invest in real estate but I only have like $500"</p></div>
        <div class="msg right" id="msg-1"><p>"Say less. Have you heard of Perus?"</p></div>
        <div class="msg left" id="msg-2"><p>"Wait you can invest in actual property for $500??"</p></div>
        <div class="msg right" id="msg-3"><p>"With your whole friend group. Together."</p></div>
        <div class="msg left short" id="msg-4"><p>"Send the link rn."</p></div>
        <div class="typing" id="typing-left"><div class="typing-dots"><div class="typing-dot d1"></div><div class="typing-dot d2"></div><div class="typing-dot d3"></div></div></div>
        <div class="typing right-side" id="typing-right"><div class="typing-dots"><div class="typing-dot d1"></div><div class="typing-dot d2"></div><div class="typing-dot d3"></div></div></div>
      </div>
    </div>
  </div>
  <div class="bb" id="footer"><span class="tl">Invest with your peers.</span><span class="sc">@perus.now</span></div>
</div>
</body></html>`;
}

// ─── Frame Capture ────────────────────────────────────────────────

async function captureFrame(page, frameNum) {
  const framePath = path.join(FRAMES_DIR, `frame_${String(frameNum).padStart(5, '0')}.png`);
  await page.screenshot({ path: framePath, type: 'png' });
}

async function captureFrames(page, count, fc) {
  for (let i = 0; i < count; i++) {
    await captureFrame(page, fc.val);
    fc.val++;
  }
}

function msToFrames(ms) {
  return Math.max(1, Math.round((ms / 1000) * FPS));
}

function frameToMs(frame) {
  return (frame / FPS) * 1000;
}

// ─── Main ─────────────────────────────────────────────────────────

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

  // Hold on empty chat (header + label visible, no messages)
  console.log('Initial hold...');
  await captureFrames(page, msToFrames(INITIAL_HOLD_MS), fc);

  // Animate each message
  for (let i = 0; i < MESSAGES.length; i++) {
    const msg = MESSAGES[i];
    const typingId = msg.side === 'left' ? 'typing-left' : 'typing-right';

    // Show typing indicator
    console.log(`  Typing indicator for msg ${i}...`);
    await page.evaluate((id) => {
      document.getElementById(id).classList.add('visible');
      // Move typing indicator to correct position in the flow
      const messages = document.getElementById('messages');
      const typing = document.getElementById(id);
      messages.appendChild(typing);
    }, typingId);

    // Add typing tick sounds during indicator
    const typingStartMs = frameToMs(fc.val);
    for (let t = 0; t < 3; t++) {
      addAudioEvent('tick', typingStartMs + t * 400);
    }

    // Capture typing indicator animation frames
    await captureFrames(page, msToFrames(TYPING_INDICATOR_MS), fc);

    // Hide typing indicator
    await page.evaluate((id) => {
      document.getElementById(id).classList.remove('visible');
    }, typingId);

    // Reveal message with pop-in animation
    console.log(`  Message ${i}: "${msg.text.substring(0, 30)}..."`);
    const msgSoundType = msg.side === 'right' ? 'send' : 'receive';
    addAudioEvent(msgSoundType, frameToMs(fc.val));

    await page.evaluate((idx) => {
      document.getElementById(`msg-${idx}`).classList.add('visible');
    }, i);

    // Capture the pop-in animation (CSS transition is 0.3s)
    await captureFrames(page, msToFrames(350), fc);

    // Pause between messages
    await captureFrames(page, msToFrames(BETWEEN_MSG_MS), fc);
  }

  // Pause after all messages
  await captureFrames(page, msToFrames(800), fc);

  // Reveal footer
  console.log('  Revealing footer...');
  addAudioEvent('footer', frameToMs(fc.val));
  await page.evaluate(() => {
    document.getElementById('footer').classList.add('visible');
  });
  await captureFrames(page, msToFrames(FOOTER_REVEAL_MS), fc);

  // Final hold
  console.log('  Final hold...');
  await captureFrames(page, msToFrames(FINAL_HOLD_MS), fc);

  await browser.close();

  const totalFrames = fc.val;
  const duration = totalFrames / FPS;
  console.log(`\nCaptured ${totalFrames} frames (${duration.toFixed(1)}s at ${FPS}fps)`);

  // Generate audio
  console.log('\nGenerating audio track...');
  const audioPath = path.join(VIDEO_OUT, 'chat-audio.wav');
  generateAudioTrack(duration, audioPath);

  // Assemble video
  console.log('\nAssembling video with ffmpeg...');
  const silentVideo = path.join(VIDEO_OUT, 'chat-silent.mp4');
  const outputFile = path.join(VIDEO_OUT, 'funny-group-chat.mp4');

  try {
    execSync([
      'ffmpeg -y',
      `-framerate ${FPS}`,
      `-i "${path.join(FRAMES_DIR, 'frame_%05d.png')}"`,
      '-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p',
      '-vf "pad=ceil(iw/2)*2:ceil(ih/2)*2"',
      `"${silentVideo}"`,
    ].join(' '), { stdio: 'inherit' });

    execSync([
      'ffmpeg -y',
      `-i "${silentVideo}"`,
      `-i "${audioPath}"`,
      '-c:v copy -c:a aac -b:a 192k -shortest',
      `"${outputFile}"`,
    ].join(' '), { stdio: 'inherit' });

    console.log(`\n✓ Video saved: ${outputFile}`);
    console.log(`  Duration: ${duration.toFixed(1)}s`);
    console.log(`  Resolution: 1080x1350`);
    console.log(`  FPS: ${FPS}`);
    console.log(`  Audio: ${audioEvents.length} sound events`);

    fs.rmSync(FRAMES_DIR, { recursive: true });
    fs.unlinkSync(silentVideo);
    fs.unlinkSync(audioPath);
    console.log('  Temp files cleaned up.');
  } catch (err) {
    console.error('ffmpeg failed:', err.message);
    console.log(`Frames: ${FRAMES_DIR}`);
  }
})();
