import {
  CLOSENESS_FX_MODES,
  SYMBOLIC_INTERACTIVE_SCENES,
  clampSymbolicProgress,
  computeSymbolicMotionMetrics,
  stepSymbolicHoldProgress,
  stepSymbolicSpring,
  createSymbolicSyncId,
  shouldEmitChocolateLiveSync
} from "../shared/featuresLogic.js";
import { escapeHtml, playIntimateSound, playChocolateStageAudio } from "./crypto.js";

let svgSeq = 0;
function nextId(prefix) {
  svgSeq = (svgSeq + 1) % 100000;
  return `${prefix}_${svgSeq}`;
}

function prefersReducedMotion() {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
  } catch {
    return false;
  }
}

export function buildCodewordArtworkSvg(variant = "chocolate") {
  const g1 = nextId("cwg1");
  const g2 = nextId("cwg2");

  if (variant === "honey") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="25" y1="8" x2="95" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE082"/>
            <stop offset="55%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#E65100"/>
          </linearGradient>
          <radialGradient id="${g2}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFD54F" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#FFB300" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="60" cy="48" rx="46" ry="30" fill="url(#${g2})"/>
        <path d="M60 12C60 12 86 38 86 55C86 69.36 74.36 80 60 80C45.64 80 34 69.36 34 55C34 38 60 12 60 12Z" fill="url(#${g1})" stroke="#FFF8E1" stroke-width="2.5"/>
        <path d="M47 46C47 46 52 36 58 30" stroke="#FFFDE7" stroke-width="3.2" stroke-linecap="round" opacity="0.82"/>
        <path d="M60 63C60 63 50 56.5 50 50.5C50 47.4 52.4 45 55.4 45C57.3 45 59 46 60 47.5C61 46 62.7 45 64.6 45C67.6 45 70 47.4 70 50.5C70 56.5 60 63 60 63Z" fill="#FFF3E0" stroke="#D81B60" stroke-width="1.6"/>
        <circle cx="92" cy="24" r="3.5" fill="#FFE082"/>
        <circle cx="28" cy="30" r="2.8" fill="#FFD54F"/>
        <circle cx="96" cy="58" r="2.5" fill="#FFAB40"/>
      </svg>
    `;
  }

  if (variant === "duo") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 132 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="16" y1="18" x2="66" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#8D4E38"/>
            <stop offset="55%" stop-color="#5D2A1F"/>
            <stop offset="100%" stop-color="#3E1712"/>
          </linearGradient>
          <linearGradient id="${g2}" x1="70" y1="14" x2="112" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE082"/>
            <stop offset="60%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#EF6C00"/>
          </linearGradient>
        </defs>
        <circle cx="44" cy="48" r="26" fill="url(#${g1})" stroke="#FFD1DC" stroke-width="2.2"/>
        <path d="M27 36C33 27 45 25 56 32C49 39 39 42 29 45" stroke="#F8BBD0" stroke-width="3" stroke-linecap="round"/>
        <path d="M88 18C88 18 110 40 110 53C110 65.15 100.15 74 88 74C75.85 74 66 65.15 66 53C66 40 88 18 88 18Z" fill="url(#${g2})" stroke="#FFF8E1" stroke-width="2.2"/>
        <path d="M66 46C66 46 54 37.5 54 30.5C54 26.8 56.8 24 60.4 24C62.7 24 64.7 25.2 66 27C67.3 25.2 69.3 24 71.6 24C75.2 24 78 26.8 78 30.5C78 37.5 66 46 66 46Z" fill="#FF4081" stroke="#FFF" stroke-width="2"/>
        <circle cx="24" cy="22" r="2.8" fill="#FF80AB"/>
        <circle cx="110" cy="24" r="3" fill="#FFE082"/>
      </svg>
    `;
  }

  if (variant === "hug") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="18" y1="18" x2="66" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF80AB"/>
            <stop offset="100%" stop-color="#D81B60"/>
          </linearGradient>
          <linearGradient id="${g2}" x1="56" y1="18" x2="104" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#CE93D8"/>
            <stop offset="100%" stop-color="#8E24AA"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="46" r="34" fill="#FF80AB" opacity="0.22"/>
        <path d="M52 68C52 68 24 51 24 35C24 27 30 21 38 21C43.5 21 48.2 24 51 28.5C53.8 24 58.5 21 64 21C72 21 78 27 78 35C78 51 52 68 52 68Z" fill="url(#${g1})" stroke="#FFF" stroke-width="2" opacity="0.92"/>
        <path d="M68 68C68 68 42 51 42 35C42 27 48 21 56 21C61.5 21 66.2 24 69 28.5C71.8 24 76.5 21 82 21C90 21 96 27 96 35C96 51 68 68 68 68Z" fill="url(#${g2})" stroke="#FFF" stroke-width="2" opacity="0.86"/>
        <circle cx="60" cy="44" r="7" fill="#FFE082" opacity="0.92"/>
      </svg>
    `;
  }

  if (variant === "forehead_kiss") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#FF80AB" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="30" y1="20" x2="90" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF9EBB"/>
            <stop offset="100%" stop-color="#E91E63"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="44" r="36" fill="url(#${g1})"/>
        <path d="M60 72C60 72 30 53 30 35C30 25 38 18 47 18C53 18 57.5 21.5 60 26C62.5 21.5 67 18 73 18C82 18 90 25 90 35C90 53 60 72 60 72Z" fill="url(#${g2})" stroke="#FFF" stroke-width="2.2"/>
        <path d="M40 20C48 11 72 11 80 20" stroke="#FFE082" stroke-width="3" stroke-linecap="round"/>
        <circle cx="60" cy="14" r="4" fill="#FFF8E1"/>
        <circle cx="48" cy="42" r="4.5" fill="#FF4081" opacity="0.45"/>
        <circle cx="72" cy="42" r="4.5" fill="#FF4081" opacity="0.45"/>
      </svg>
    `;
  }

  if (variant === "cuddle") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="20" y1="26" x2="100" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFCCBC"/>
            <stop offset="100%" stop-color="#F48FB1"/>
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="54" rx="44" ry="26" fill="url(#${g1})" stroke="#FFF" stroke-width="2.2"/>
        <circle cx="48" cy="40" r="14" fill="#FFE0EC" stroke="#EC407A" stroke-width="2"/>
        <circle cx="72" cy="42" r="14" fill="#FFF3E0" stroke="#FB8C00" stroke-width="2"/>
        <path d="M60 60C60 60 51 54 51 49C51 46.5 53 44.5 55.5 44.5C57.3 44.5 58.9 45.4 60 46.8C61.1 45.4 62.7 44.5 64.5 44.5C67 44.5 69 46.5 69 49C69 54 60 60 60 60Z" fill="#E91E63"/>
        <path d="M24 58C38 46 82 46 96 58" stroke="#FFF" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>
      </svg>
    `;
  }

  if (variant === "handhold") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 132 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="10" y1="44" x2="122" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF80AB"/>
            <stop offset="50%" stop-color="#FFD54F"/>
            <stop offset="100%" stop-color="#CE93D8"/>
          </linearGradient>
        </defs>
        <path d="M16 52C32 42 48 42 62 49C76 56 94 52 116 40" stroke="url(#${g1})" stroke-width="5" stroke-linecap="round"/>
        <path d="M16 40C36 48 52 50 66 44C80 38 96 42 116 52" stroke="#FFF" stroke-width="3" stroke-linecap="round" opacity="0.88"/>
        <circle cx="66" cy="46" r="13" fill="#FFD54F" opacity="0.35"/>
        <path d="M66 55C66 55 56 48.5 56 42.5C56 39.4 58.4 37 61.4 37C63.3 37 65 38 66 39.5C67 38 68.7 37 70.6 37C73.6 37 76 39.4 76 42.5C76 48.5 66 55 66 55Z" fill="#FF4081" stroke="#FFF" stroke-width="1.8"/>
      </svg>
    `;
  }

  if (variant === "blush_whisper") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="16" y1="14" x2="104" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#F43F5E"/>
            <stop offset="100%" stop-color="#9D174D"/>
          </linearGradient>
        </defs>
        <rect x="14" y="14" width="92" height="60" rx="22" fill="url(#${g1})" stroke="#FBCFE8" stroke-width="2"/>
        <path d="M34 44C42 36 52 36 60 44C68 52 78 52 86 44" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
        <circle cx="38" cy="52" r="7" fill="#FDA4AF" opacity="0.65"/>
        <circle cx="82" cy="52" r="7" fill="#FDA4AF" opacity="0.65"/>
        <path d="M60 36C60 36 53 31 53 26.8C53 24.4 54.9 22.5 57.2 22.5C58.6 22.5 59.5 23.2 60 24.1C60.5 23.2 61.4 22.5 62.8 22.5C65.1 22.5 67 24.4 67 26.8C67 31 60 36 60 36Z" fill="#FFF"/>
      </svg>
    `;
  }

  if (variant === "slow_dance") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 132 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="132" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1E1B4B"/>
            <stop offset="100%" stop-color="#581C87"/>
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="120" height="76" rx="18" fill="url(#${g1})" stroke="#E9D5FF" stroke-width="1.6"/>
        <path d="M40 20C31 24 27 35 32 45C36 53 45 57 53 54C44 52 38 44 39 34C40 27 44 22 40 20Z" fill="#FDE68A"/>
        <ellipse cx="78" cy="48" rx="22" ry="12" stroke="#F472B6" stroke-width="2" transform="rotate(-14 78 48)"/>
        <circle cx="64" cy="48" r="6" fill="#FF80AB" stroke="#FFF" stroke-width="1.5"/>
        <circle cx="92" cy="44" r="6" fill="#93C5FD" stroke="#FFF" stroke-width="1.5"/>
        <circle cx="96" cy="22" r="2" fill="#FEF08A"/>
        <circle cx="110" cy="34" r="1.8" fill="#FBCFE8"/>
      </svg>
    `;
  }

  if (variant === "starbridge") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 132 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${g1}" x1="0" y1="0" x2="132" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1E1038"/>
            <stop offset="100%" stop-color="#4A154B"/>
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="120" height="76" rx="18" fill="url(#${g1})" stroke="#CE93D8" stroke-width="1.6"/>
        <path d="M28 56C44 28 88 28 104 56" stroke="#FFD54F" stroke-width="2.2" stroke-dasharray="4 4" stroke-linecap="round"/>
        <circle cx="28" cy="56" r="8" fill="#FF80AB" stroke="#FFF" stroke-width="1.8"/>
        <circle cx="104" cy="56" r="8" fill="#64B5F6" stroke="#FFF" stroke-width="1.8"/>
        <path d="M66 28C66 28 60 23.5 60 19.8C60 17.6 61.7 16 63.8 16C65 16 65.7 16.6 66 17.3C66.3 16.6 67 16 68.2 16C70.3 16 72 17.6 72 19.8C72 23.5 66 28 66 28Z" fill="#FFD54F"/>
        <circle cx="44" cy="24" r="2" fill="#FFF59D"/>
        <circle cx="90" cy="22" r="2.2" fill="#FFF59D"/>
        <circle cx="110" cy="28" r="1.6" fill="#E1BEE7"/>
      </svg>
    `;
  }

  // Default: "chocolate"
  return `
    <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${g1}" x1="22" y1="14" x2="98" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#9C5640"/>
          <stop offset="52%" stop-color="#6A3024"/>
          <stop offset="100%" stop-color="#3E1712"/>
        </linearGradient>
        <radialGradient id="${g2}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FF80AB" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#D81B60" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="48" rx="46" ry="30" fill="url(#${g2})"/>
      <path d="M60 76C60 76 24 54 24 34C24 23 32.5 15 43.5 15C50.4 15 56.5 18.6 60 24C63.5 18.6 69.6 15 76.5 15C87.5 15 96 23 96 34C96 54 60 76 60 76Z" fill="url(#${g1})" stroke="#FFD1DC" stroke-width="2.5"/>
      <path d="M35 30C42 22 51 22 57 29C63 23 73 22 83 31C76 39 67 42 58 40C49 44 40 39 35 30Z" fill="#FF80AB" opacity="0.88"/>
      <path d="M40 33C46 28 52 29 56 32" stroke="#FFF" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>
      <circle cx="88" cy="20" r="3" fill="#FFD54F"/>
      <circle cx="30" cy="22" r="2.4" fill="#FF80AB"/>
      <circle cx="92" cy="58" r="2.2" fill="#F8BBD0"/>
    </svg>
  `;
}

const FX_PARTICLE_POOLS = {
  hug: ["🫂", "💖", "✨", "🤍"],
  heartbeat: ["💓", "❤️", "💞", "✨"],
  kiss: ["💋", "😘", "💕", "✨"],
  forehead_kiss: ["🥹", "🤍", "✨", "💖"],
  cuddle: ["🧸", "✨", "💞", "🔥"],
  handhold: ["🤝", "🫶", "✨", "💖"],
  chocolate_melt: ["🍫", "🍓", "🔥", "💖"],
  honey_drip: ["🍯", "✨", "💛", "🔥"],
  blush_whisper: ["🫣", "💋", "🌸", "💓"],
  slow_dance: ["🌙", "✨", "💫", "💖"],
  lap_nap: ["😴", "🤍", "☁️", "✨"],
  starbridge: ["🌌", "⭐", "✨", "💫"]
};

function buildAmbientShowerHtml(modeKey) {
  if (prefersReducedMotion()) return "";
  const pool = FX_PARTICLE_POOLS[modeKey] || FX_PARTICLE_POOLS.heartbeat;
  let html = "";
  for (let i = 0; i < 14; i++) {
    const emoji = pool[i % pool.length];
    const left = 8 + ((i * 23) % 84);
    const top = 16 + ((i * 19) % 66);
    const dx = ((i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 9));
    const dy = -(32 + (i % 4) * 16);
    const delay = ((i % 6) * 0.14).toFixed(2);
    const dur = (1.8 + (i % 4) * 0.25).toFixed(2);
    html += `<span class="fx-ambient-dot" style="left:${left}%;top:${top}%;--adx:${dx}px;--ady:${dy}px;animation-delay:${delay}s;animation-duration:${dur}s">${emoji}</span>`;
  }
  return html;
}

function buildFxStageBody(modeKey, rawCaption) {
  const caption = escapeHtml(rawCaption || "");
  const ambient = buildAmbientShowerHtml(modeKey);

  if (modeKey === "hug") {
    return `
      <div class="fx-aura-backdrop"></div>
      ${ambient}
      <div class="fx-hug-orb fx-hug-left">💖</div>
      <div class="fx-hug-orb fx-hug-right">💜</div>
      <div class="fx-hug-ring"></div>
      <div class="fx-hug-core">🫂</div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "kiss") {
    return `
      <div class="fx-aura-backdrop fx-rose-backdrop"></div>
      ${ambient}
      <div class="fx-kiss-comet">💋</div>
      <div class="fx-kiss-burst k1">😘</div>
      <div class="fx-kiss-burst k2">💋</div>
      <div class="fx-kiss-burst k3">💕</div>
      <div class="fx-kiss-burst k4">💋</div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "forehead_kiss") {
    return `
      <div class="fx-aura-backdrop fx-warm-backdrop"></div>
      ${ambient}
      <div class="fx-forehead-scene">
        <div class="fx-halo-crown">✨</div>
        <div class="fx-forehead-heart">🥹</div>
        <div class="fx-forehead-beam"></div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "cuddle") {
    return `
      <div class="fx-aura-backdrop fx-warm-backdrop"></div>
      ${ambient}
      <div class="fx-cuddle-nest">
        <div class="fx-cuddle-glow"></div>
        <div class="fx-cuddle-pair">
          <span class="fx-cuddle-heart l">💖</span>
          <span class="fx-cuddle-bear">🧸</span>
          <span class="fx-cuddle-heart r">🧡</span>
        </div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "handhold") {
    const lg = nextId("fxh");
    return `
      <div class="fx-aura-backdrop"></div>
      ${ambient}
      <div class="fx-handhold-stage">
        <svg class="fx-hand-svg" viewBox="0 0 260 120" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${lg}" x1="20" y1="60" x2="240" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FF80AB"/>
              <stop offset="50%" stop-color="#FFD54F"/>
              <stop offset="100%" stop-color="#C084FC"/>
            </linearGradient>
          </defs>
          <path class="fx-thread-left" d="M10 72 C 60 52, 95 54, 130 62" stroke="url(#${lg})" stroke-width="6" stroke-linecap="round"/>
          <path class="fx-thread-right" d="M250 72 C 200 52, 165 54, 130 62" stroke="url(#${lg})" stroke-width="6" stroke-linecap="round"/>
        </svg>
        <div class="fx-hand-clasp">🫶</div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "chocolate_melt") {
    return `
      <div class="fx-aura-backdrop fx-choco-backdrop"></div>
      ${ambient}
      <div class="fx-melt-stage">
        <div class="fx-melt-drip d1"></div>
        <div class="fx-melt-drip d2"></div>
        <div class="fx-melt-drip d3"></div>
        <div class="fx-melt-core">🍫</div>
        <div class="fx-melt-heart">💖</div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "honey_drip") {
    return `
      <div class="fx-aura-backdrop fx-honey-backdrop"></div>
      ${ambient}
      <div class="fx-honey-stage">
        <div class="fx-honey-drop h1"></div>
        <div class="fx-honey-drop h2"></div>
        <div class="fx-honey-core">🍯</div>
        <div class="fx-honey-ripple"></div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "blush_whisper") {
    return `
      <div class="fx-aura-backdrop fx-rose-backdrop"></div>
      ${ambient}
      <div class="fx-whisper-stage">
        <div class="fx-whisper-wave w1"></div>
        <div class="fx-whisper-wave w2"></div>
        <div class="fx-whisper-core">🫣</div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "slow_dance") {
    return `
      <div class="fx-aura-backdrop fx-sky-backdrop"></div>
      ${ambient}
      <div class="fx-dance-stage">
        <div class="fx-dance-moon">🌙</div>
        <div class="fx-dance-orbit">
          <span class="fx-dancer a">💖</span>
          <span class="fx-dancer b">💙</span>
        </div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "lap_nap") {
    return `
      <div class="fx-aura-backdrop fx-sky-backdrop"></div>
      ${ambient}
      <div class="fx-nap-stage">
        <div class="fx-nap-cloud">☁️</div>
        <div class="fx-nap-core">😴</div>
        <div class="fx-nap-heart">🤍</div>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  if (modeKey === "starbridge") {
    return `
      <div class="fx-aura-backdrop fx-sky-backdrop"></div>
      ${ambient}
      <div class="fx-bridge-wrap">
        <span class="fx-city-heart left">💖</span>
        <span class="fx-bridge-arc"></span>
        <span class="fx-bridge-star">✨</span>
        <span class="fx-city-heart right">💙</span>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  // Default: "heartbeat"
  return `
    <div class="fx-aura-backdrop"></div>
    ${ambient}
    <div class="fx-pulse-ring r1"></div>
    <div class="fx-pulse-ring r2"></div>
    <svg class="fx-ecg-svg" viewBox="0 0 280 70" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="fx-ecg-line" d="M0 38 H72 L86 24 L98 54 L114 10 L130 58 L142 32 L156 38 H280" stroke="#FF80AB" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div class="fx-pulse-center">💓</div>
    <div class="fx-caption-pill">${caption}</div>
  `;
}

let activeFxStage = null;
let activeFxTimer = null;

export function playClosenessAnimation(mode = "heartbeat", captionOverride = "", opts = {}) {
  const validMode = CLOSENESS_FX_MODES.find(m => m.key === mode) || CLOSENESS_FX_MODES[1];
  const symbolicSceneId = opts?.symbolicSceneId || "";
  const host = document.getElementById("chat-screen");
  if (!host || host.style.display === "none") return;

  if (activeFxStage) {
    activeFxStage.remove();
    activeFxStage = null;
  }
  clearTimeout(activeFxTimer);

  const stage = document.createElement("div");
  stage.className = `closeness-fx-stage fx-${validMode.key}${prefersReducedMotion() ? " fx-reduced" : ""}`;
  stage.setAttribute("aria-hidden", "true");

  if (symbolicSceneId) {
    const sym = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === symbolicSceneId);
    if (sym) {
      if (!opts?.silent) playIntimateSound(sym.id);
      stage.className = `closeness-fx-stage fx-symbolic-stage${prefersReducedMotion() ? " fx-reduced" : ""}`;
      const symAmbient = buildAmbientShowerHtml(sym.fx || "honey_drip");
      stage.innerHTML = `
        <div class="fx-aura-backdrop fx-honey-cocoa-backdrop"></div>
        ${symAmbient}
        <div class="fx-symbolic-centerpiece" style="--sym-p:1;--sym-approach:1;--sym-immerse:1;--sym-peak:1;--sym-swirl:0px;">
          ${buildSymbolicSceneSvg(sym.id)}
        </div>
        <div class="fx-caption-pill">${escapeHtml(captionOverride || sym.defaultCaption)}</div>
      `;
      host.appendChild(stage);
      activeFxStage = stage;
      activeFxTimer = setTimeout(() => {
        stage.classList.add("fx-fade-out");
        setTimeout(() => {
          if (activeFxStage === stage) activeFxStage = null;
          stage.remove();
        }, 360);
      }, 2900);
      return;
    }
  }

  if (!opts?.silent) playIntimateSound(validMode.key);
  const caption = captionOverride || validMode.caption;
  stage.innerHTML = buildFxStageBody(validMode.key, caption);

  host.appendChild(stage);
  activeFxStage = stage;
  activeFxTimer = setTimeout(() => {
    stage.classList.add("fx-fade-out");
    setTimeout(() => {
      if (activeFxStage === stage) activeFxStage = null;
      stage.remove();
    }, 360);
  }, 2700);
}

export function spawnBurstParticles(anchorEl, emojis = ["💖", "✨", "💕"]) {
  if (!anchorEl || prefersReducedMotion()) return;
  const rect = anchorEl.getBoundingClientRect?.();
  if (!rect || (!rect.width && !rect.height)) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  emojis.slice(0, 6).forEach((em, idx) => {
    const p = document.createElement("span");
    p.className = "fx-mini-particle";
    p.innerText = em;
    const angle = (-Math.PI * 0.85) + (idx / Math.max(1, emojis.length - 1)) * (Math.PI * 0.7);
    const dist = 34 + (idx % 2) * 18;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty("--dx", `${Math.round(Math.cos(angle) * dist)}px`);
    p.style.setProperty("--dy", `${Math.round(Math.sin(angle) * dist - 14)}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 680);
  });
}

export function buildSymbolicSceneSvg(sceneId = "choc_honey_dip") {
  const g1 = nextId("sym1");
  const g2 = nextId("sym2");
  const g3 = nextId("sym3");
  const g4 = nextId("sym4");
  const clip = nextId("symc");

  if (sceneId === "cartoon_hug") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="54%" r="54%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.72"/>
            <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="50" y1="40" x2="110" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF9EBB"/>
            <stop offset="100%" stop-color="#D81B60"/>
          </linearGradient>
          <linearGradient id="${g3}" x1="110" y1="40" x2="170" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE082"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="84" rx="86" ry="54" fill="url(#${g1})"/>
        <circle class="sym-ripple-ring" cx="110" cy="82" r="34" stroke="#FFE082" stroke-width="2" fill="none"/>
        <circle class="sym-ripple-ring sym-ripple-ring-2" cx="110" cy="82" r="24" stroke="#FF8FA3" stroke-width="2" fill="none"/>
        <!-- Left Chibi Character -->
        <g class="sym-mover sym-hug-left-chibi">
          <ellipse cx="76" cy="110" rx="22" ry="24" fill="url(#${g2})" stroke="#FFF8E1" stroke-width="2"/>
          <circle cx="76" cy="68" r="23" fill="#FFE6EE" stroke="#FF8FA3" stroke-width="2.2"/>
          <!-- Hair & Cute Ears -->
          <path d="M54 66C54 50 65 42 78 42C90 42 98 51 98 64C90 56 64 56 54 66Z" fill="#4B201B"/>
          <!-- Happy Blush & Eyes -->
          <circle cx="65" cy="73" r="4.2" fill="#FF6B8B" opacity="0.55"/>
          <circle cx="87" cy="73" r="4.2" fill="#FF6B8B" opacity="0.55"/>
          <path d="M65 67C67 64 70 64 72 67" stroke="#4B201B" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M80 67C82 64 85 64 87 67" stroke="#4B201B" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M72 76C74.5 79 77.5 79 80 76" stroke="#D81B60" stroke-width="2" stroke-linecap="round"/>
          <!-- Reaching Hug Arm -->
          <path d="M90 102C102 98 112 102 118 108" stroke="#FFE6EE" stroke-width="8" stroke-linecap="round"/>
        </g>
        <!-- Right Chibi Character -->
        <g class="sym-mover sym-hug-right-chibi">
          <ellipse cx="144" cy="110" rx="22" ry="24" fill="url(#${g3})" stroke="#FFF8E1" stroke-width="2"/>
          <circle cx="144" cy="68" r="23" fill="#FFF3DC" stroke="#FFB300" stroke-width="2.2"/>
          <path d="M122 64C122 50 132 42 145 42C157 42 166 51 166 66C155 56 131 56 122 64Z" fill="#2C100F"/>
          <circle cx="133" cy="73" r="4.2" fill="#FF8FA3" opacity="0.55"/>
          <circle cx="155" cy="73" r="4.2" fill="#FF8FA3" opacity="0.55"/>
          <path d="M133 67C135 64 138 64 140 67" stroke="#2C100F" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M148 67C150 64 153 64 155 67" stroke="#2C100F" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M140 76C142.5 79 145.5 79 148 76" stroke="#B45309" stroke-width="2" stroke-linecap="round"/>
          <!-- Reaching Hug Arm -->
          <path d="M130 102C118 98 108 102 102 108" stroke="#FFF3DC" stroke-width="8" stroke-linecap="round"/>
        </g>
        <!-- Peak Unison Heart & Sparkles -->
        <g class="sym-peak-sparks">
          <path d="M110 48C110 48 97 38 97 29.5C97 25 100.6 21.5 105 21.5C107.6 21.5 109.2 22.8 110 24.6C110.8 22.8 112.4 21.5 115 21.5C119.4 21.5 123 25 123 29.5C123 38 110 48 110 48Z" fill="#FF4081" stroke="#FFF8E1" stroke-width="2"/>
          <path d="M48 44L51 50L57 53L51 56L48 62L45 56L39 53L45 50Z" fill="#FFE082"/>
          <path d="M172 42L175 48L181 51L175 54L172 60L169 54L163 51L169 48Z" fill="#FF8FA3"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "cartoon_kiss") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="52%" cy="54%" r="54%">
            <stop offset="0%" stop-color="#FF8FA3" stop-opacity="0.65"/>
            <stop offset="55%" stop-color="#FFB300" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="84" rx="84" ry="52" fill="url(#${g1})"/>
        <circle class="sym-ripple-ring" cx="122" cy="78" r="24" stroke="#FF8FA3" stroke-width="2" fill="none"/>
        <!-- Receiver Cute Chibi (Right) -->
        <g class="sym-mover sym-kiss-receiver">
          <ellipse cx="144" cy="112" rx="22" ry="22" fill="#FFE082" stroke="#FFF8E1" stroke-width="2"/>
          <circle cx="144" cy="72" r="25" fill="#FFF3DC" stroke="#FFB300" stroke-width="2.2"/>
          <path d="M120 68C121 50 133 43 145 43C158 43 168 52 169 68C158 58 131 58 120 68Z" fill="#2C100F"/>
          <circle class="sym-blush-spot" cx="130" cy="77" r="6" fill="#FF4D8D"/>
          <circle class="sym-blush-spot" cx="156" cy="77" r="5" fill="#FF4D8D"/>
          <path d="M132 70C134 67 137 67 139 70" stroke="#2C100F" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M149 70C151 67 154 67 156 70" stroke="#2C100F" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M140 81C143 84 147 84 150 81" stroke="#D81B60" stroke-width="2" stroke-linecap="round"/>
        </g>
        <!-- Leaning Kissing Chibi (Left) -->
        <g class="sym-mover sym-kiss-sender">
          <ellipse cx="76" cy="112" rx="22" ry="22" fill="#F43F5E" stroke="#FFE082" stroke-width="2"/>
          <circle cx="76" cy="72" r="25" fill="#FFE6EE" stroke="#FF8FA3" stroke-width="2.2"/>
          <path d="M51 68C52 50 64 43 76 43C89 43 99 52 100 68C89 58 62 58 51 68Z" fill="#4B201B"/>
          <circle class="sym-blush-spot" cx="64" cy="77" r="5" fill="#FF6B8B"/>
          <circle class="sym-blush-spot" cx="89" cy="77" r="6" fill="#FF6B8B"/>
          <path d="M64 70C66 67 69 67 71 70" stroke="#4B201B" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M81 70C83 67 86 67 88 70" stroke="#4B201B" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="94" cy="80" r="3.4" fill="#E11D48"/>
        </g>
        <!-- Traveling Ruby Kiss Heart -->
        <g class="sym-kiss-heart-orb">
          <path d="M110 78C110 78 100 71 100 64.5C100 61 102.7 58.2 106.2 58.2C108.1 58.2 109.3 59.1 110 60.5C110.7 59.1 111.9 58.2 113.8 58.2C117.3 58.2 120 61 120 64.5C120 71 110 78 110 78Z" fill="#FF1744" stroke="#FFF8E1" stroke-width="1.8"/>
        </g>
        <g class="sym-peak-sparks">
          <path d="M110 38C110 38 102 32 102 26.5C102 23.4 104.4 21 107.4 21C109 21 109.7 21.8 110 22.7C110.3 21.8 111 21 112.6 21C115.6 21 118 23.4 118 26.5C118 32 110 38 110 38Z" fill="#FFE082"/>
          <path d="M174 44L177 50L183 53L177 56L174 62L171 56L165 53L171 50Z" fill="#FF8FA3"/>
          <circle cx="48" cy="44" r="3.5" fill="#FFE082"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "cartoon_cuddle") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="62%" r="54%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.68"/>
            <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="40" y1="86" x2="180" y2="144" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#8D4E38"/>
            <stop offset="50%" stop-color="#4B201B"/>
            <stop offset="100%" stop-color="#2C100F"/>
          </linearGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="88" rx="88" ry="52" fill="url(#${g1})"/>
        <!-- Cozy Pillow Nest Back -->
        <ellipse cx="110" cy="112" rx="74" ry="26" fill="#3B1512" stroke="#FFE082" stroke-width="2"/>
        <!-- Left & Right Cuddle Chibis -->
        <g class="sym-mover sym-cuddle-left">
          <circle cx="80" cy="80" r="22" fill="#FFE6EE" stroke="#FF8FA3" stroke-width="2.2"/>
          <path d="M58 76C60 60 71 54 81 54C92 54 101 62 102 76C92 68 68 68 58 76Z" fill="#4B201B"/>
          <circle cx="70" cy="85" r="4" fill="#FF6B8B" opacity="0.6"/>
          <path d="M70 78C72 75.5 75 75.5 77 78" stroke="#4B201B" stroke-width="2" stroke-linecap="round"/>
          <path d="M84 78C86 75.5 89 75.5 91 78" stroke="#4B201B" stroke-width="2" stroke-linecap="round"/>
          <path d="M77 88C79.5 90.5 82.5 90.5 85 88" stroke="#D81B60" stroke-width="2" stroke-linecap="round"/>
        </g>
        <g class="sym-mover sym-cuddle-right">
          <circle cx="140" cy="82" r="22" fill="#FFF3DC" stroke="#FFB300" stroke-width="2.2"/>
          <path d="M118 78C120 62 131 56 141 56C152 56 161 64 162 78C152 70 128 70 118 78Z" fill="#2C100F"/>
          <circle cx="150" cy="87" r="4" fill="#FF8FA3" opacity="0.6"/>
          <path d="M130 80C132 77.5 135 77.5 137 80" stroke="#2C100F" stroke-width="2" stroke-linecap="round"/>
          <path d="M144 80C146 77.5 149 77.5 151 80" stroke="#2C100F" stroke-width="2" stroke-linecap="round"/>
          <path d="M137 90C139.5 92.5 142.5 92.5 145 90" stroke="#B45309" stroke-width="2" stroke-linecap="round"/>
        </g>
        <!-- Velvet Silk Blanket Front -->
        <path d="M36 106C54 90 166 90 184 106C180 128 150 142 110 142C70 142 40 128 36 106Z" fill="url(#${g2})" stroke="#FFE082" stroke-width="2.4"/>
        <path d="M52 104C78 96 142 96 168 104" stroke="#FFD1DC" stroke-width="2.4" stroke-linecap="round" opacity="0.78"/>
        <path d="M110 127C110 127 100 120 100 114.5C100 111.5 102.4 109.2 105.4 109.2C107.3 109.2 109 110.2 110 111.7C111 110.2 112.7 109.2 114.6 109.2C117.6 109.2 120 111.5 120 114.5C120 120 110 127 110 127Z" fill="#FF8FA3"/>
        <g class="sym-peak-sparks">
          <path d="M110 44C110 44 101 37 101 31C101 27.6 103.6 25 107 25C108.6 25 109.5 25.8 110 27C110.5 25.8 111.4 25 113 25C116.4 25 119 27.6 119 31C119 37 110 44 110 44Z" fill="#FFE082"/>
          <path d="M54 54L57 60L63 63L57 66L54 72L51 66L45 63L51 60Z" fill="#FF8FA3"/>
          <path d="M168 54L171 60L177 63L171 66L168 72L165 66L159 63L165 60Z" fill="#FFE082"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "cartoon_handhold") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="54%" r="54%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.76"/>
            <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="82" rx="86" ry="52" fill="url(#${g1})"/>
        <circle class="sym-ripple-ring" cx="110" cy="82" r="24" stroke="#FFE082" stroke-width="2.4" fill="none"/>
        <circle class="sym-ripple-ring sym-ripple-ring-2" cx="110" cy="82" r="16" stroke="#FF8FA3" stroke-width="2" fill="none"/>
        <!-- Left Cute Sleeve & Hand -->
        <g class="sym-mover sym-hand-left">
          <rect x="6" y="70" width="38" height="24" rx="10" fill="#E11D48" stroke="#FFD1DC" stroke-width="2"/>
          <path d="M40 73H74C79 73 83 76 83 80C83 84 79 87 74 87H56C56 87 78 87 78 92C78 96 73 98 66 98H40V73Z" fill="#FFE6EE" stroke="#FF8FA3" stroke-width="2"/>
        </g>
        <!-- Right Cute Sleeve & Hand -->
        <g class="sym-mover sym-hand-right">
          <rect x="176" y="70" width="38" height="24" rx="10" fill="#D97706" stroke="#FFE082" stroke-width="2"/>
          <path d="M180 73H146C141 73 137 76 137 80C137 84 141 87 146 87H164C164 87 142 87 142 92C142 96 147 98 154 98H180V73Z" fill="#FFF3DC" stroke="#FFB300" stroke-width="2"/>
        </g>
        <!-- Center Golden Heart Link -->
        <g class="sym-peak-sparks">
          <circle cx="110" cy="82" r="16" fill="rgba(255, 179, 0, 0.34)"/>
          <path d="M110 92C110 92 98 83.5 98 76C98 71.8 101.4 68.5 105.6 68.5C108 68.5 109.3 69.7 110 71.2C110.7 69.7 112 68.5 114.4 68.5C118.6 68.5 122 71.8 122 76C122 83.5 110 92 110 92Z" fill="#FF4081" stroke="#FFE082" stroke-width="2"/>
          <path d="M110 26L113 33L120 36L113 39L110 46L107 39L100 36L107 33Z" fill="#FFE082"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "honey_jar_swirl") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="62%" r="52%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.76"/>
            <stop offset="55%" stop-color="#FFB300" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#4B201B" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="56" y1="68" x2="164" y2="144" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFF3B0"/>
            <stop offset="38%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
          <linearGradient id="${g3}" x1="110" y1="10" x2="110" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#F6D365"/>
            <stop offset="100%" stop-color="#B45309"/>
          </linearGradient>
          <clipPath id="${clip}">
            <rect x="64" y="64" width="92" height="78" rx="24"/>
          </clipPath>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="96" rx="84" ry="52" fill="url(#${g1})"/>
        <rect x="62" y="62" width="96" height="82" rx="26" fill="rgba(255,248,225,0.18)" stroke="#FFE082" stroke-width="2.4"/>
        <rect x="74" y="54" width="72" height="12" rx="6" fill="rgba(255,236,179,0.34)" stroke="#FFD54F" stroke-width="2"/>
        <g clip-path="url(#${clip})">
          <rect x="64" y="88" width="92" height="56" fill="url(#${g2})"/>
          <ellipse class="sym-liquid-top" cx="110" cy="88" rx="46" ry="9" fill="#FFE082" opacity="0.94"/>
          <ellipse class="sym-ripple-ring" cx="110" cy="88" rx="22" ry="5" stroke="#FFFDE7" stroke-width="2" fill="none"/>
          <ellipse class="sym-ripple-ring sym-ripple-ring-2" cx="110" cy="88" rx="14" ry="3.5" stroke="#FFE082" stroke-width="1.8" fill="none"/>
          <!-- Liquid Honey Swirl Ribbon -->
          <path class="sym-liquid-ribbon" d="M74 96C88 106 102 94 114 104C126 114 140 96 150 104" stroke="#FFF8E1" stroke-width="3" stroke-linecap="round" fill="none"/>
        </g>
        <g class="sym-mover sym-dipper-mover">
          <rect x="106.5" y="4" width="7" height="46" rx="3.5" fill="url(#${g3})" stroke="#FFF8E1" stroke-width="1.2"/>
          <rect x="97" y="46" width="26" height="7" rx="3.5" fill="#F59E0B" stroke="#FFF3C4" stroke-width="1.2"/>
          <rect x="95" y="53" width="30" height="7.5" rx="3.75" fill="#FBBF24" stroke="#FFF8E1" stroke-width="1.2"/>
          <rect x="97" y="60.5" width="26" height="7" rx="3.5" fill="#D97706" stroke="#FFE082" stroke-width="1.2"/>
          <path class="sym-liquid-ribbon" d="M110 68C110 68 117 75 117 79C117 82.5 113.9 85 110 85C106.1 85 103 82.5 103 79C103 75 110 68 110 68Z" fill="#FFB300" stroke="#FFF8E1" stroke-width="1.2"/>
        </g>
        <path d="M76 78C76 78 74 102 78 122" stroke="#FFFDE7" stroke-width="2.8" stroke-linecap="round" opacity="0.52"/>
        <rect x="86" y="102" width="48" height="24" rx="10" fill="#4B201B" stroke="#FFE082" stroke-width="1.6"/>
        <path d="M110 119C110 119 103 114.5 103 110.5C103 108.4 104.6 106.8 106.7 106.8C108 106.8 109.2 107.5 110 108.6C110.8 107.5 112 106.8 113.3 106.8C115.4 106.8 117 108.4 117 110.5C117 114.5 110 119 110 119Z" fill="#FFB300"/>
        <g class="sym-peak-sparks">
          <path d="M52 54L55 60L61 63L55 66L52 72L49 66L43 63L49 60Z" fill="#FFE082"/>
          <path d="M168 48L170.5 53L175.5 55.5L170.5 58L168 63L165.5 58L160.5 55.5L165.5 53Z" fill="#FF8FA3"/>
          <circle cx="152" cy="36" r="3.5" fill="#FFF8E1"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "strawberry_fondue") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="50%" cy="66%" r="54%">
            <stop offset="0%" stop-color="#FFB300" stop-opacity="0.56"/>
            <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="50" y1="88" x2="170" y2="144" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#7A382B"/>
            <stop offset="52%" stop-color="#4B201B"/>
            <stop offset="100%" stop-color="#2C100F"/>
          </linearGradient>
          <linearGradient id="${g3}" x1="90" y1="22" x2="130" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF6B8B"/>
            <stop offset="58%" stop-color="#E11D48"/>
            <stop offset="100%" stop-color="#9F1239"/>
          </linearGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="110" cy="96" rx="86" ry="52" fill="url(#${g1})"/>
        <ellipse cx="110" cy="96" rx="64" ry="18" fill="#3B1512" stroke="#FFE082" stroke-width="2"/>
        <ellipse class="sym-liquid-top" cx="110" cy="98" rx="58" ry="14" fill="#6A3024"/>
        <ellipse class="sym-ripple-ring" cx="110" cy="98" rx="26" ry="7" stroke="#FFE082" stroke-width="2" fill="none"/>
        <ellipse class="sym-ripple-ring sym-ripple-ring-2" cx="110" cy="98" rx="16" ry="4.5" stroke="#FF8FA3" stroke-width="1.8" fill="none"/>
        <g class="sym-mover sym-berry-mover">
          <line x1="110" y1="0" x2="110" y2="24" stroke="#FFE082" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M110 68C96 68 86 52 88 38C90 27 100 24 110 24C120 24 130 27 132 38C134 52 124 68 110 68Z" fill="url(#${g3})" stroke="#FFD1DC" stroke-width="2"/>
          <path d="M96 26C101 20 106 23 110 18C114 23 119 20 124 26C118 29 113 27 110 30C107 27 102 29 96 26Z" fill="#34D399" stroke="#ECFDF5" stroke-width="1.2"/>
          <circle cx="101" cy="38" r="1.6" fill="#FFE082"/>
          <circle cx="117" cy="39" r="1.6" fill="#FFE082"/>
          <circle cx="109" cy="45" r="1.6" fill="#FFE082"/>
          <circle cx="103" cy="54" r="1.6" fill="#FFE082"/>
          <circle cx="116" cy="54" r="1.6" fill="#FFE082"/>
          <path class="sym-glaze-coat" d="M94 52C101 58 119 58 126 52C122 62 116 68 110 68C104 68 98 62 94 52Z" fill="#4B201B"/>
          <!-- Flowing Melted Cocoa Ribbon -->
          <path class="sym-liquid-ribbon" d="M104 63C104 71 107 75 107 79C107 82 103 83 102 80" stroke="#6A3024" stroke-width="3" stroke-linecap="round"/>
        </g>
        <path d="M46 96C46 124 74 142 110 142C146 142 174 124 174 96C158 109 135 113 110 113C85 113 62 109 46 96Z" fill="url(#${g2})" stroke="#FFE082" stroke-width="2.2"/>
        <path class="sym-liquid-ribbon" d="M74 114C86 124 102 116 110 123C122 115 138 123 148 113" stroke="#FFE082" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
        <path d="M110 131C110 131 101 125 101 120C101 117.4 103.1 115.4 105.6 115.4C107.3 115.4 108.9 116.3 110 117.7C111.1 116.3 112.7 115.4 114.4 115.4C116.9 115.4 119 117.4 119 120C119 125 110 131 110 131Z" fill="#FF8FA3"/>
        <g class="sym-peak-sparks">
          <path d="M52 60L55 66L61 69L55 72L52 78L49 72L43 69L49 66Z" fill="#FFE082"/>
          <path d="M168 56L171 62L177 65L171 68L168 74L165 68L159 65L165 62Z" fill="#FF8FA3"/>
        </g>
      </svg>
    `;
  }

  if (sceneId === "heart_lock_key") {
    return `
      <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="${g1}" cx="56%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#FFE082" stop-opacity="0.76"/>
            <stop offset="55%" stop-color="#FF8FA3" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="${g2}" x1="100" y1="44" x2="178" y2="132" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#7A382B"/>
            <stop offset="52%" stop-color="#4B201B"/>
            <stop offset="100%" stop-color="#2C100F"/>
          </linearGradient>
          <linearGradient id="${g3}" x1="20" y1="74" x2="112" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFF3B0"/>
            <stop offset="50%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#F59E0B"/>
          </linearGradient>
        </defs>
        <ellipse class="sym-aura-glow" cx="126" cy="84" rx="84" ry="56" fill="url(#${g1})"/>
        <path class="sym-lock-shackle" d="M114 60V42C114 27 125 18 139 18C153 18 164 27 164 42V60" stroke="#FFE082" stroke-width="8" stroke-linecap="round"/>
        <path d="M139 134C139 134 94 104 94 74C94 59 105.5 48 120 48C128.5 48 135.4 52.4 139 59C142.6 52.4 149.5 48 158 48C172.5 48 184 59 184 74C184 104 139 134 139 134Z" fill="url(#${g2})" stroke="#FFE082" stroke-width="2.6"/>
        <circle class="sym-keyhole-glow" cx="139" cy="85" r="16" fill="#FFB300" opacity="0.28"/>
        <circle cx="139" cy="83" r="6.5" fill="#1F0A09" stroke="#FFE082" stroke-width="1.6"/>
        <path d="M136 86H142L144 102H134L136 86Z" fill="#1F0A09" stroke="#FFE082" stroke-width="1.4"/>
        <circle class="sym-ripple-ring" cx="139" cy="86" r="24" stroke="#FFE082" stroke-width="2.2" fill="none"/>
        <circle class="sym-ripple-ring sym-ripple-ring-2" cx="139" cy="86" r="16" stroke="#FF8FA3" stroke-width="2" fill="none"/>
        <g class="sym-mover sym-key-mover">
          <path d="M56 97C56 97 38 86 38 74.5C38 68.5 42.8 64 48.5 64C52 64 54.6 65.8 56 68.4C57.4 65.8 60 64 63.5 64C69.2 64 74 68.5 74 74.5C74 86 56 97 56 97Z" fill="url(#${g3})" stroke="#FFF8E1" stroke-width="2"/>
          <circle cx="56" cy="78" r="4.5" fill="#4B201B"/>
          <rect x="72" y="79" width="44" height="7" rx="3.5" fill="url(#${g3})" stroke="#FFF8E1" stroke-width="1.4"/>
          <rect x="98" y="86" width="5" height="9" rx="2" fill="#FFB300" stroke="#FFF8E1" stroke-width="1.1"/>
          <rect x="107" y="86" width="5" height="11" rx="2" fill="#FFB300" stroke="#FFF8E1" stroke-width="1.1"/>
        </g>
        <g class="sym-peak-sparks">
          <path d="M139 23C139 23 132 18 132 13.8C132 11.5 133.8 10 136 10C137.4 10 138.4 10.7 139 11.8C139.6 10.7 140.6 10 142 10C144.2 10 146 11.5 146 13.8C146 18 139 23 139 23Z" fill="#FF8FA3"/>
          <path d="M192 48L195 54L201 57L195 60L192 66L189 60L183 57L189 54Z" fill="#FFE082"/>
          <circle cx="88" cy="40" r="3.5" fill="#FFD1DC"/>
        </g>
      </svg>
    `;
  }

  // Default: "choc_honey_dip"
  return `
    <svg class="sym-scene-svg" viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="${g1}" cx="50%" cy="66%" r="54%">
          <stop offset="0%" stop-color="#FFE082" stop-opacity="0.76"/>
          <stop offset="55%" stop-color="#FFB300" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#2C100F" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${g2}" x1="50" y1="88" x2="170" y2="144" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF3B0"/>
          <stop offset="45%" stop-color="#FFB300"/>
          <stop offset="100%" stop-color="#D97706"/>
        </linearGradient>
        <linearGradient id="${g3}" x1="84" y1="20" x2="136" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#8D4E38"/>
          <stop offset="52%" stop-color="#5D2A1F"/>
          <stop offset="100%" stop-color="#2C100F"/>
        </linearGradient>
      </defs>
      <ellipse class="sym-aura-glow" cx="110" cy="96" rx="86" ry="52" fill="url(#${g1})"/>
      <ellipse cx="110" cy="96" rx="64" ry="18" fill="#D97706" stroke="#FFF8E1" stroke-width="2"/>
      <ellipse class="sym-liquid-top" cx="110" cy="98" rx="58" ry="14" fill="#FFE082"/>
      <ellipse class="sym-ripple-ring" cx="110" cy="98" rx="28" ry="7" stroke="#FFFDE7" stroke-width="2.2" fill="none"/>
      <ellipse class="sym-ripple-ring sym-ripple-ring-2" cx="110" cy="98" rx="18" ry="4.8" stroke="#FFB300" stroke-width="1.8" fill="none"/>
      <g class="sym-mover sym-choc-mover">
        <line x1="110" y1="0" x2="110" y2="24" stroke="#FFD1DC" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="85" y="23" width="50" height="44" rx="11" fill="url(#${g3})" stroke="#FFE082" stroke-width="2"/>
        <rect x="92" y="30" width="36" height="30" rx="6" fill="none" stroke="rgba(255,224,130,0.34)" stroke-width="1.4"/>
        <path d="M110 52C110 52 101 46 101 41C101 38.4 103 36.4 105.6 36.4C107.3 36.4 108.9 37.3 110 38.7C111.1 37.3 112.7 36.4 114.4 36.4C117 36.4 119 38.4 119 41C119 46 110 52 110 52Z" fill="#FF8FA3" stroke="#FFF" stroke-width="1.2"/>
        <path class="sym-glaze-coat" d="M86 55C93 61 101 57 110 61C119 57 127 61 134 55V58C134 63 130 67 124 67H96C90 67 86 63 86 58Z" fill="#FFB300"/>
        <!-- Flowing Honey Drip Ribbon -->
        <path class="sym-liquid-ribbon" d="M98 63C98 72 101 76 101 81C101 84 96 84 96 81" stroke="#FFE082" stroke-width="3" stroke-linecap="round"/>
        <path class="sym-liquid-ribbon" d="M122 63C122 70 119 75 119 79" stroke="#FFB300" stroke-width="2.6" stroke-linecap="round"/>
      </g>
      <path d="M46 96C46 124 74 142 110 142C146 142 174 124 174 96C158 109 135 113 110 113C85 113 62 109 46 96Z" fill="url(#${g2})" stroke="#FFF8E1" stroke-width="2.2"/>
      <path class="sym-liquid-ribbon" d="M74 114C88 124 102 116 112 124C122 116 136 123 148 114" stroke="#FFFDE7" stroke-width="2.2" stroke-linecap="round" opacity="0.72"/>
      <path d="M110 130C110 130 102 124.5 102 120C102 117.6 104 115.8 106.3 115.8C107.8 115.8 109.1 116.6 110 117.9C110.9 116.6 112.2 115.8 113.7 115.8C116 115.8 118 117.6 118 120C118 124.5 110 130 110 130Z" fill="#4B201B"/>
      <g class="sym-peak-sparks">
        <path d="M52 56L55 62L61 65L55 68L52 74L49 68L43 65L49 62Z" fill="#FFE082"/>
        <path d="M168 54L171 60L177 63L171 66L168 72L165 66L159 63L165 60Z" fill="#FF8FA3"/>
        <circle cx="156" cy="40" r="3" fill="#FFF8E1"/>
      </g>
    </svg>
  `;
}

// =========================================
// TWO-WAY LIVE SCENE BUS & INTERACTIVE STAGE
// =========================================
const liveSceneRegistry = new Map();
let activeLiveStage = null;
let dismissedRemoteStageKey = "";

function registerLiveSceneInstance(syncId, controller) {
  if (!syncId || !controller) return () => {};
  let set = liveSceneRegistry.get(syncId);
  if (!set) {
    set = new Set();
    liveSceneRegistry.set(syncId, set);
  }
  set.add(controller);
  return () => {
    const cur = liveSceneRegistry.get(syncId);
    if (!cur) return;
    cur.delete(controller);
    if (cur.size === 0) liveSceneRegistry.delete(syncId);
  };
}

export function mountInteractiveSymbolicScene(hostEl, {
  sceneId = "choc_honey_dip",
  syncId = "",
  initialProgress = 0.24,
  autoPlay = true,
  isPreview = false,
  isLiveStage = false,
  onSyncEmit = null,
  onStageClick = null,
  onPeak = null
} = {}) {
  if (!hostEl) return null;
  let activeScene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === sceneId) || SYMBOLIC_INTERACTIVE_SCENES[0];
  const resolvedSyncId = String(syncId || "").trim() || createSymbolicSyncId();
  const reduced = prefersReducedMotion();

  let targetProgress = clampSymbolicProgress(initialProgress);
  let springState = { value: targetProgress, velocity: 0 };
  let isHolding = false;
  let isAutoPlaying = Boolean(autoPlay) && !reduced;
  let autoPhase = Math.asin(Math.max(-1, Math.min(1, (targetProgress - 0.57) / 0.43)));
  let peakBursted = false;
  let rafId = 0;
  let lastTs = performance.now();
  let lastEmitAt = 0;
  let partnerLiveUntil = 0;
  let lastRemoteTs = 0;
  let localInteractUntil = 0;

  hostEl.classList.add("sym-interactive-host");
  hostEl.innerHTML = `
    <div class="sym-stage-wrap${isLiveStage ? " sym-stage-hero" : ""}" role="group" aria-label="${activeScene.title} animation stage">
      <div class="sym-svg-host">${buildSymbolicSceneSvg(activeScene.id)}</div>
      <div class="sym-partner-live-pill" aria-live="polite">💛 Partner Live</div>
      <div class="sym-peak-badge" aria-live="polite">${activeScene.peakLabel}</div>
      <div class="sym-stage-hint">Hold stage ya slider drag karein ✨</div>
    </div>
    <div class="sym-meter-row">
      <span class="sym-meter-status">Touch Sync</span>
      <span class="sym-meter-pct">0%</span>
    </div>
    <div class="sym-slider-wrap">
      <input type="range" class="sym-slider" min="0" max="100" step="1" value="${Math.round(targetProgress * 100)}" aria-label="${activeScene.title} depth slider">
    </div>
    <div class="sym-controls-row">
      <button type="button" class="game-mini-btn sym-hold-btn" aria-pressed="false">🫶 Hold to Feel</button>
      <button type="button" class="game-mini-btn sym-auto-btn${isAutoPlaying ? " active" : ""}" aria-pressed="${isAutoPlaying ? "true" : "false"}">${isAutoPlaying ? "⏸️ Auto On" : "▶️ Auto"}</button>
      ${onStageClick ? `<button type="button" class="game-mini-btn sym-stage-btn">✨ Live Stage</button>` : ""}
    </div>
  `;

  const stageWrap = hostEl.querySelector(".sym-stage-wrap");
  const partnerPill = hostEl.querySelector(".sym-partner-live-pill");
  const peakBadge = hostEl.querySelector(".sym-peak-badge");
  const pctLabel = hostEl.querySelector(".sym-meter-pct");
  const statusLabel = hostEl.querySelector(".sym-meter-status");
  const slider = hostEl.querySelector(".sym-slider");
  const holdBtn = hostEl.querySelector(".sym-hold-btn");
  const autoBtn = hostEl.querySelector(".sym-auto-btn");
  const stageBtn = hostEl.querySelector(".sym-stage-btn");

  const emitSync = (force = false) => {
    if (isPreview || typeof onSyncEmit !== "function") return;
    const nowMs = Date.now();
    if (!shouldEmitChocolateLiveSync(lastEmitAt, nowMs, force, 110)) return;
    lastEmitAt = nowMs;
    const p = clampSymbolicProgress(targetProgress);
    onSyncEmit({
      syncId: resolvedSyncId,
      sceneId: activeScene.id,
      progress: Number(p.toFixed(3)),
      holding: isHolding,
      stageOpen: Boolean(isLiveStage),
      isPeak: p >= 0.96,
      force
    });
  };

  let lastCssP = "";
  let lastCssApproach = "";
  let lastCssImmerse = "";
  let lastCssPeak = "";
  let lastCssSwirl = "";
  let lastPctStr = "";
  let lastStatusStr = "";
  let lastPercentNum = -1;
  let lastPeakBool = null;
  let lastHoldingBool = null;
  let lastPartnerLiveBool = null;
  let isManuallyPaused = false;
  let isIntersecting = true;

  const isHostRenderable = () => {
    if (!hostEl.isConnected || isManuallyPaused) return false;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
    if (hostEl.offsetParent === null && getComputedStyle(hostEl).position !== "fixed") return false;
    return isIntersecting;
  };

  const applyMetrics = () => {
    const p = springState.value;
    const m = computeSymbolicMotionMetrics(p);
    const pStr = m.p.toFixed(3);
    const appStr = m.approach.toFixed(3);
    const immStr = m.immersion.toFixed(3);
    const pkStr = m.peakIntensity.toFixed(3);
    const swirlPx = `${(Math.sin(m.p * Math.PI * 3.5) * m.immersion * 7.5).toFixed(1)}px`;
    const partnerLive = Date.now() < partnerLiveUntil;

    if (pStr !== lastCssP) {
      lastCssP = pStr;
      stageWrap.style.setProperty("--sym-p", pStr);
    }
    if (appStr !== lastCssApproach) {
      lastCssApproach = appStr;
      stageWrap.style.setProperty("--sym-approach", appStr);
    }
    if (immStr !== lastCssImmerse) {
      lastCssImmerse = immStr;
      stageWrap.style.setProperty("--sym-immerse", immStr);
    }
    if (pkStr !== lastCssPeak) {
      lastCssPeak = pkStr;
      stageWrap.style.setProperty("--sym-peak", pkStr);
    }
    if (swirlPx !== lastCssSwirl) {
      lastCssSwirl = swirlPx;
      stageWrap.style.setProperty("--sym-swirl", swirlPx);
    }

    if (lastPeakBool !== m.isPeak) {
      lastPeakBool = m.isPeak;
      stageWrap.classList.toggle("is-peak", m.isPeak);
      peakBadge?.classList.toggle("visible", m.isPeak);
    }
    if (lastHoldingBool !== isHolding) {
      lastHoldingBool = isHolding;
      stageWrap.classList.toggle("is-holding", isHolding);
    }
    if (lastPartnerLiveBool !== partnerLive) {
      lastPartnerLiveBool = partnerLive;
      stageWrap.classList.toggle("is-partner-live", partnerLive);
      partnerPill?.classList.toggle("visible", partnerLive);
    }

    if (slider && lastPercentNum !== m.percent) {
      lastPercentNum = m.percent;
      slider.value = String(m.percent);
    }
    const pctText = `${m.percent}%`;
    if (pctLabel && pctText !== lastPctStr) {
      lastPctStr = pctText;
      pctLabel.innerText = pctText;
    }
    if (statusLabel) {
      let nextStatus = "💛 Slide or Hold";
      if (partnerLive) nextStatus = "💛 Partner Touching Live!";
      else if (m.isPeak) nextStatus = `✨ ${activeScene.peakLabel}`;
      else if (isHolding) nextStatus = "🔥 Feeling Deeper...";
      else if (isAutoPlaying) nextStatus = "🍯 Gentle Auto Loop";
      if (nextStatus !== lastStatusStr) {
        lastStatusStr = nextStatus;
        statusLabel.innerText = nextStatus;
      }
    }

    if (m.isPeak && !peakBursted) {
      peakBursted = true;
      spawnBurstParticles(stageWrap, [Array.from(activeScene.icon || "🍯")[0] || "🍯", "✨", "💖", "💛"]);
      try { navigator.vibrate?.([24, 40, 28]); } catch {}
      if (!isPreview && (isHolding || partnerLive || isLiveStage)) {
        playChocolateStageAudio(activeScene.id, "peak");
      }
      if (typeof onPeak === "function") onPeak(activeScene, partnerLive);
    } else if (!m.isPeak && m.p < 0.84) {
      peakBursted = false;
    }
  };

  const syncAutoBtnUi = () => {
    if (!autoBtn) return;
    autoBtn.classList.toggle("active", isAutoPlaying);
    autoBtn.setAttribute("aria-pressed", String(isAutoPlaying));
    autoBtn.innerText = isAutoPlaying ? "⏸️ Auto On" : "▶️ Auto";
  };

  const setHoldingState = holding => {
    if (isHolding === holding) return;
    isHolding = holding;
    localInteractUntil = Date.now() + 900;
    if (holding) {
      isAutoPlaying = false;
      syncAutoBtnUi();
      playChocolateStageAudio(activeScene.id, "hold");
    }
    if (holdBtn) {
      holdBtn.classList.toggle("active", holding);
      holdBtn.setAttribute("aria-pressed", String(holding));
      holdBtn.innerText = holding ? "🔥 Feeling..." : "🫶 Hold to Feel";
    }
    applyMetrics();
    emitSync(true);
  };

  const startLoop = () => {
    if (rafId || !isHostRenderable()) return;
    lastTs = performance.now();
    const tick = now => {
      if (!hostEl.isConnected) {
        rafId = 0;
        destroyObservers();
        unregister();
        return;
      }
      if (!isHostRenderable()) {
        rafId = 0;
        return;
      }
      const dt = Math.min(50, Math.max(8, now - lastTs));
      lastTs = now;
      const partnerActive = Date.now() < partnerLiveUntil;

      if (isHolding) {
        localInteractUntil = Date.now() + 700;
        targetProgress = stepSymbolicHoldProgress(targetProgress, true, dt);
        springState = stepSymbolicSpring(springState, targetProgress, dt);
        applyMetrics();
        emitSync(targetProgress >= 0.96 && !peakBursted);
      } else if (isAutoPlaying && !reduced && !partnerActive) {
        autoPhase += (dt / 1000) * 1.45;
        targetProgress = clampSymbolicProgress(0.57 + 0.43 * Math.sin(autoPhase));
        springState = { value: targetProgress, velocity: 0 };
        applyMetrics();
      } else if (!isAutoPlaying && !partnerActive && targetProgress > 0.16 && targetProgress < 0.96 && document.activeElement !== slider && Date.now() > localInteractUntil) {
        targetProgress = stepSymbolicHoldProgress(targetProgress, false, dt, 0.16);
        springState = stepSymbolicSpring(springState, targetProgress, dt);
        applyMetrics();
        if (targetProgress <= 0.165) emitSync(true);
      } else if (Math.abs(springState.value - targetProgress) > 0.002 || Math.abs(springState.velocity) > 0.004) {
        springState = reduced ? { value: targetProgress, velocity: 0 } : stepSymbolicSpring(springState, targetProgress, dt);
        applyMetrics();
      }

      const needsMoreFrames =
        isHolding ||
        (isAutoPlaying && !reduced && !partnerActive) ||
        partnerActive ||
        Math.abs(springState.value - targetProgress) > 0.002 ||
        Math.abs(springState.velocity) > 0.004 ||
        (!isAutoPlaying && !partnerActive && targetProgress > 0.16 && targetProgress < 0.96 && document.activeElement !== slider && Date.now() > localInteractUntil);

      if (needsMoreFrames && isHostRenderable()) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        if (partnerLiveUntil && Date.now() >= partnerLiveUntil) {
          partnerLiveUntil = 0;
          applyMetrics();
        }
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  let io = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(entries => {
      const entry = entries[0];
      isIntersecting = Boolean(entry?.isIntersecting);
      if (isIntersecting && (isAutoPlaying || isHolding || Date.now() < partnerLiveUntil)) {
        startLoop();
      } else if (!isIntersecting && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { threshold: 0.05 });
    io.observe(hostEl);
  }

  const onVisChange = () => {
    if (document.visibilityState === "hidden") {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (isAutoPlaying || isHolding || Date.now() < partnerLiveUntil) {
      startLoop();
    }
  };
  document.addEventListener("visibilitychange", onVisChange);

  const destroyObservers = () => {
    io?.disconnect?.();
    io = null;
    document.removeEventListener("visibilitychange", onVisChange);
  };

  const stopBubbleEvents = ev => ev.stopPropagation();

  if (slider) {
    slider.addEventListener("pointerdown", ev => {
      ev.stopPropagation();
      localInteractUntil = Date.now() + 1200;
    });
    slider.addEventListener("click", stopBubbleEvents);
    slider.addEventListener("input", ev => {
      ev.stopPropagation();
      isAutoPlaying = false;
      partnerLiveUntil = 0;
      localInteractUntil = Date.now() + 1200;
      syncAutoBtnUi();
      setHoldingState(false);
      targetProgress = clampSymbolicProgress(Number(slider.value) / 100);
      springState = reduced ? { value: targetProgress, velocity: 0 } : { value: springState.value, velocity: springState.velocity };
      applyMetrics();
      startLoop();
      emitSync(targetProgress >= 0.96);
    });
    slider.addEventListener("change", ev => {
      ev.stopPropagation();
      emitSync(true);
    });
  }

  const bindHoldTarget = el => {
    if (!el) return;
    el.addEventListener("pointerdown", ev => {
      ev.stopPropagation();
      partnerLiveUntil = 0;
      setHoldingState(true);
      startLoop();
    });
    const endHold = ev => {
      ev?.stopPropagation?.();
      if (!isHolding) return;
      setHoldingState(false);
      startLoop();
    };
    el.addEventListener("pointerup", endHold);
    el.addEventListener("pointercancel", endHold);
    el.addEventListener("pointerleave", endHold);
    el.addEventListener("click", stopBubbleEvents);
  };

  bindHoldTarget(holdBtn);
  bindHoldTarget(stageWrap);

  holdBtn?.addEventListener("keydown", ev => {
    if (ev.key === " " || ev.key === "Enter") {
      ev.preventDefault();
      ev.stopPropagation();
      setHoldingState(true);
      startLoop();
    }
  });
  holdBtn?.addEventListener("keyup", ev => {
    if (ev.key === " " || ev.key === "Enter") {
      ev.stopPropagation();
      setHoldingState(false);
      startLoop();
    }
  });

  autoBtn?.addEventListener("click", ev => {
    ev.stopPropagation();
    isAutoPlaying = !isAutoPlaying;
    if (isAutoPlaying) {
      partnerLiveUntil = 0;
      autoPhase = Math.asin(Math.max(-1, Math.min(1, (targetProgress - 0.57) / 0.43)));
    }
    syncAutoBtnUi();
    applyMetrics();
    if (isAutoPlaying) startLoop();
  });

  stageBtn?.addEventListener("click", ev => {
    ev.stopPropagation();
    if (typeof onStageClick === "function") onStageClick(activeScene, springState.value);
  });

  const controller = {
    getSyncId: () => resolvedSyncId,
    getSceneId: () => activeScene.id,
    getProgress: () => springState.value,
    pause() {
      isManuallyPaused = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resume() {
      isManuallyPaused = false;
      if ((isAutoPlaying && !reduced) || isHolding || Date.now() < partnerLiveUntil) {
        startLoop();
      }
    },
    setScene(nextSceneId) {
      const nextScene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === nextSceneId);
      if (!nextScene) return;
      activeScene = nextScene;
      const svgHost = hostEl.querySelector(".sym-svg-host");
      if (svgHost) svgHost.innerHTML = buildSymbolicSceneSvg(nextScene.id);
      if (peakBadge) peakBadge.innerText = nextScene.peakLabel;
      peakBursted = false;
      applyMetrics();
    },
    applyRemotePacket(packet) {
      if (!packet || packet.ts <= lastRemoteTs) return;
      if (Date.now() < localInteractUntil && document.activeElement === slider) return;
      lastRemoteTs = packet.ts;
      if (packet.sceneId && packet.sceneId !== activeScene.id) {
        this.setScene(packet.sceneId);
      }
      isAutoPlaying = false;
      syncAutoBtnUi();
      partnerLiveUntil = Date.now() + (packet.holding ? 2600 : 1800);
      targetProgress = clampSymbolicProgress(packet.progress);
      if (reduced) {
        springState = { value: targetProgress, velocity: 0 };
      }
      applyMetrics();
      startLoop();
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      destroyObservers();
      unregister();
    },
    isPreview
  };

  const unregister = isPreview ? () => {} : registerLiveSceneInstance(resolvedSyncId, controller);

  applyMetrics();
  if (isAutoPlaying && !reduced) startLoop();

  return controller;
}

export function closeInteractiveLiveStage({ emitSync = null } = {}) {
  if (!activeLiveStage) return;
  const { overlay, ctrl, syncId, sceneId, progress, onCloseSync } = activeLiveStage;
  dismissedRemoteStageKey = `${syncId}:${Math.floor(Date.now() / 60000)}`;
  const emitter = emitSync || onCloseSync;
  if (typeof emitter === "function") {
    emitter({
      syncId,
      sceneId,
      progress: Number((ctrl?.getProgress?.() ?? progress ?? 0.24).toFixed(3)),
      holding: false,
      stageOpen: false,
      isPeak: false,
      force: true
    });
  }
  ctrl?.destroy?.();
  overlay.remove();
  activeLiveStage = null;
}

export function openInteractiveLiveStage({
  sceneId = "choc_honey_dip",
  syncId = "",
  caption = "",
  initialProgress = 0.28,
  autoPlay = false,
  isFromPartner = false,
  onSyncEmit = null,
  onSendCard = null,
  onWarmBack = null,
  onPeak = null
} = {}) {
  const scene = SYMBOLIC_INTERACTIVE_SCENES.find(s => s.id === sceneId) || SYMBOLIC_INTERACTIVE_SCENES[0];
  const resolvedSyncId = String(syncId || "").trim() || createSymbolicSyncId();
  const host = document.getElementById("chat-screen") || document.body;

  if (activeLiveStage) {
    activeLiveStage.ctrl?.destroy?.();
    activeLiveStage.overlay.remove();
    activeLiveStage = null;
  }

  const overlay = document.createElement("div");
  overlay.id = "chocolate-live-stage";
  overlay.className = "chocolate-live-stage-backdrop";
  overlay.innerHTML = `
    <div class="chocolate-live-stage-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(scene.title)} live stage">
      <div class="live-stage-head">
        <div class="live-stage-title-wrap">
          <span class="live-stage-title">${escapeHtml(scene.icon)} ${escapeHtml(scene.title)}</span>
          <span class="live-stage-badge">${isFromPartner ? "💛 Partner Invited You Live!" : "🟢 Live Two-Way Sync"}</span>
        </div>
        <button type="button" class="ep-close-btn live-stage-close" aria-label="Close live stage">✕</button>
      </div>
      <div class="live-stage-mount"></div>
      <div class="live-stage-caption">${escapeHtml(caption || scene.defaultCaption)}</div>
      <div class="live-stage-footer">
        ${onSendCard ? `<button type="button" class="game-mini-btn active live-stage-send-btn">💌 Send Card to Chat</button>` : ""}
        ${onWarmBack ? `<button type="button" class="game-mini-btn sym-warm-back-btn live-stage-warm-btn">💓 Send Warmth Back</button>` : ""}
      </div>
    </div>
  `;

  host.appendChild(overlay);
  const mountEl = overlay.querySelector(".live-stage-mount");
  const ctrl = mountInteractiveSymbolicScene(mountEl, {
    sceneId: scene.id,
    syncId: resolvedSyncId,
    initialProgress,
    autoPlay,
    isLiveStage: true,
    onSyncEmit,
    onPeak
  });

  activeLiveStage = {
    overlay,
    ctrl,
    syncId: resolvedSyncId,
    sceneId: scene.id,
    progress: initialProgress,
    onCloseSync: onSyncEmit
  };

  overlay.querySelector(".live-stage-close")?.addEventListener("click", () => {
    closeInteractiveLiveStage({ emitSync: onSyncEmit });
  });
  overlay.addEventListener("click", ev => {
    if (ev.target === overlay) closeInteractiveLiveStage({ emitSync: onSyncEmit });
  });
  overlay.querySelector(".live-stage-send-btn")?.addEventListener("click", async () => {
    if (typeof onSendCard === "function") {
      await onSendCard({ sceneId: ctrl?.getSceneId?.() || scene.id, syncId: resolvedSyncId, caption });
    }
    closeInteractiveLiveStage({ emitSync: onSyncEmit });
  });
  overlay.querySelector(".live-stage-warm-btn")?.addEventListener("click", async () => {
    playChocolateStageAudio(scene.id, "warm");
    if (typeof onWarmBack === "function") {
      await onWarmBack({ scene, syncId: resolvedSyncId });
    }
  });

  playChocolateStageAudio(scene.id, "open");

  if (!isFromPartner && typeof onSyncEmit === "function") {
    onSyncEmit({
      syncId: resolvedSyncId,
      sceneId: scene.id,
      progress: Number(clampSymbolicProgress(initialProgress).toFixed(3)),
      holding: false,
      stageOpen: true,
      isPeak: initialProgress >= 0.96,
      force: true
    });
  }

  return ctrl;
}

export function applyRemoteChocolateLiveSync(packet, {
  onSyncEmit = null,
  onWarmBack = null,
  onPeak = null,
  canAutoOpenStage = false
} = {}) {
  if (!packet || !packet.syncId) return;
  const targets = liveSceneRegistry.get(packet.syncId);
  if (targets) {
    targets.forEach(ctrl => ctrl.applyRemotePacket(packet));
  }

  const stageKey = `${packet.syncId}:${Math.floor(Date.now() / 60000)}`;
  if (packet.stageOpen && canAutoOpenStage && !activeLiveStage && dismissedRemoteStageKey !== stageKey) {
    openInteractiveLiveStage({
      sceneId: packet.sceneId,
      syncId: packet.syncId,
      initialProgress: packet.progress,
      autoPlay: false,
      isFromPartner: true,
      onSyncEmit,
      onWarmBack,
      onPeak
    });
    const newTargets = liveSceneRegistry.get(packet.syncId);
    newTargets?.forEach(ctrl => ctrl.applyRemotePacket(packet));
  } else if (activeLiveStage && activeLiveStage.syncId === packet.syncId) {
    const badge = activeLiveStage.overlay.querySelector(".live-stage-badge");
    if (badge) badge.innerText = packet.holding ? "🔥 Partner Holding Live!" : "💛 Partner Touching Live!";
  }
}


