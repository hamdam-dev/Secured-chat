import { CLOSENESS_FX_MODES } from "../shared/featuresLogic.js";

function prefersReducedMotion() {
  try {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
  } catch {
    return false;
  }
}

export function buildCodewordArtworkSvg(variant = "chocolate") {
  if (variant === "honey") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="cwHoneyGrad" x1="25" y1="8" x2="95" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE082"/>
            <stop offset="55%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#E65100"/>
          </linearGradient>
          <radialGradient id="cwHoneyGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFD54F" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#FFB300" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="60" cy="48" rx="46" ry="30" fill="url(#cwHoneyGlow)"/>
        <path d="M60 12C60 12 86 38 86 55C86 69.36 74.36 80 60 80C45.64 80 34 69.36 34 55C34 38 60 12 60 12Z" fill="url(#cwHoneyGrad)" stroke="#FFF8E1" stroke-width="2.5"/>
        <path d="M47 46C47 46 52 36 58 30" stroke="#FFFDE7" stroke-width="3.2" stroke-linecap="round" opacity="0.78"/>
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
          <linearGradient id="cwDuoChoc" x1="16" y1="18" x2="66" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#8D4E38"/>
            <stop offset="55%" stop-color="#5D2A1F"/>
            <stop offset="100%" stop-color="#3E1712"/>
          </linearGradient>
          <linearGradient id="cwDuoHoney" x1="70" y1="14" x2="112" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE082"/>
            <stop offset="60%" stop-color="#FFB300"/>
            <stop offset="100%" stop-color="#EF6C00"/>
          </linearGradient>
        </defs>
        <circle cx="44" cy="48" r="26" fill="url(#cwDuoChoc)" stroke="#FFD1DC" stroke-width="2.2"/>
        <path d="M27 36C33 27 45 25 56 32C49 39 39 42 29 45" stroke="#F8BBD0" stroke-width="3" stroke-linecap="round"/>
        <path d="M88 18C88 18 110 40 110 53C110 65.15 100.15 74 88 74C75.85 74 66 65.15 66 53C66 40 88 18 88 18Z" fill="url(#cwDuoHoney)" stroke="#FFF8E1" stroke-width="2.2"/>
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
          <linearGradient id="cwHugL" x1="18" y1="18" x2="66" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF80AB"/>
            <stop offset="100%" stop-color="#D81B60"/>
          </linearGradient>
          <linearGradient id="cwHugR" x1="56" y1="18" x2="104" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#CE93D8"/>
            <stop offset="100%" stop-color="#8E24AA"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="46" r="34" fill="#FF80AB" opacity="0.18"/>
        <path d="M52 68C52 68 24 51 24 35C24 27 30 21 38 21C43.5 21 48.2 24 51 28.5C53.8 24 58.5 21 64 21C72 21 78 27 78 35C78 51 52 68 52 68Z" fill="url(#cwHugL)" stroke="#FFF" stroke-width="2" opacity="0.92"/>
        <path d="M68 68C68 68 42 51 42 35C42 27 48 21 56 21C61.5 21 66.2 24 69 28.5C71.8 24 76.5 21 82 21C90 21 96 27 96 35C96 51 68 68 68 68Z" fill="url(#cwHugR)" stroke="#FFF" stroke-width="2" opacity="0.86"/>
        <circle cx="60" cy="44" r="7" fill="#FFE082" opacity="0.88"/>
      </svg>
    `;
  }

  if (variant === "starbridge") {
    return `
      <svg class="cw-art-svg" viewBox="0 0 132 88" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="cwSkyBg" x1="0" y1="0" x2="132" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1E1038"/>
            <stop offset="100%" stop-color="#4A154B"/>
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="120" height="76" rx="18" fill="url(#cwSkyBg)" stroke="#CE93D8" stroke-width="1.6"/>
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
        <linearGradient id="cwChocGrad" x1="22" y1="14" x2="98" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#9C5640"/>
          <stop offset="52%" stop-color="#6A3024"/>
          <stop offset="100%" stop-color="#3E1712"/>
        </linearGradient>
        <radialGradient id="cwChocGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FF80AB" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#D81B60" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="48" rx="46" ry="30" fill="url(#cwChocGlow)"/>
      <path d="M60 76C60 76 24 54 24 34C24 23 32.5 15 43.5 15C50.4 15 56.5 18.6 60 24C63.5 18.6 69.6 15 76.5 15C87.5 15 96 23 96 34C96 54 60 76 60 76Z" fill="url(#cwChocGrad)" stroke="#FFD1DC" stroke-width="2.5"/>
      <path d="M35 30C42 22 51 22 57 29C63 23 73 22 83 31C76 39 67 42 58 40C49 44 40 39 35 30Z" fill="#FF80AB" opacity="0.88"/>
      <path d="M40 33C46 28 52 29 56 32" stroke="#FFF" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>
      <circle cx="88" cy="20" r="3" fill="#FFD54F"/>
      <circle cx="30" cy="22" r="2.4" fill="#FF80AB"/>
      <circle cx="92" cy="58" r="2.2" fill="#F8BBD0"/>
    </svg>
  `;
}

let activeFxStage = null;
let activeFxTimer = null;

export function playClosenessAnimation(mode = "heartbeat", captionOverride = "") {
  const validMode = CLOSENESS_FX_MODES.find(m => m.key === mode) || CLOSENESS_FX_MODES[1];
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

  const caption = captionOverride || validMode.caption;

  if (validMode.key === "hug") {
    stage.innerHTML = `
      <div class="fx-aura-backdrop"></div>
      <div class="fx-hug-orb fx-hug-left">💖</div>
      <div class="fx-hug-orb fx-hug-right">💜</div>
      <div class="fx-hug-core">🫂</div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  } else if (validMode.key === "kiss") {
    stage.innerHTML = `
      <div class="fx-aura-backdrop"></div>
      <div class="fx-kiss-comet">💋</div>
      <div class="fx-kiss-burst k1">😘</div>
      <div class="fx-kiss-burst k2">💕</div>
      <div class="fx-kiss-burst k3">✨</div>
      <div class="fx-kiss-burst k4">💋</div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  } else if (validMode.key === "starbridge") {
    stage.innerHTML = `
      <div class="fx-aura-backdrop fx-sky-backdrop"></div>
      <div class="fx-bridge-wrap">
        <span class="fx-city-heart left">💖</span>
        <span class="fx-bridge-arc"></span>
        <span class="fx-bridge-star">✨</span>
        <span class="fx-city-heart right">💙</span>
      </div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  } else {
    stage.innerHTML = `
      <div class="fx-aura-backdrop"></div>
      <div class="fx-pulse-ring r1"></div>
      <div class="fx-pulse-ring r2"></div>
      <div class="fx-pulse-center">💓</div>
      <div class="fx-caption-pill">${caption}</div>
    `;
  }

  host.appendChild(stage);
  activeFxStage = stage;
  activeFxTimer = setTimeout(() => {
    stage.classList.add("fx-fade-out");
    setTimeout(() => {
      if (activeFxStage === stage) activeFxStage = null;
      stage.remove();
    }, 360);
  }, 2600);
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
