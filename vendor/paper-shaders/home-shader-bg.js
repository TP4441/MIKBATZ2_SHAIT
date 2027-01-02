/* Home hero ambient background powered by Paper Shaders (@paper-design/shaders@0.0.84, Apache-2.0).
 * Single-screen effect scoped strictly to #homeView .home-block[data-block="hero"] in Classic mode.
 *
 * Guardrails:
 * - Static CSS fallback is always present underneath; zero layout shift.
 * - Disabled on mobile/narrow viewports (<= 768px), coarse pointers (touch),
 *   prefers-reduced-motion: reduce, Save-Data, and low-core/low-memory devices
 *   (no WebGL context or shader modules are even loaded).
 * - Automatically disposes the WebGL2 context when leaving Home or entering RPG mode.
 * - Exposes an accessible Pause/Play toggle (WCAG 2.2.2) persisted in localStorage.
 */

const PAUSED_STORAGE_KEY = "mikbatz2_home_shader_paused";
const ACTIVE_SPEED_LIGHT = 0.12;
const ACTIVE_SPEED_DARK = 0.10;
// Soft ambient backdrop needs only a modest pixel budget (~147k px),
// keeping GPU fill-rate minimal compared to full-viewport HiDPI rendering.
const MAX_PIXEL_COUNT = 512 * 288;
const MIN_PIXEL_RATIO = 1;

// Calm near-monochrome paper (light) and night-desk slate (dark) palettes.
// Intentionally avoids saturated purple gradients or neon glow so contrast remains >= 6:1.
const PALETTES = {
  light: ["#FFFFFF", "#FAF8F4", "#EFEAE0", "#F7F4EE"],
  dark: ["#171322", "#1F1A2E", "#121723", "#1C2130"],
};

const ICON_PAUSE =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
const ICON_PLAY =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';

const mqReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mqMobileOrTouch = window.matchMedia("(max-width: 768px), (pointer: coarse)");

let shaderModulesPromise = null;
let mount = null;
let mountedTheme = null;
let isMounting = false;
let userPaused = readPausedPref();
let activeReason = "init";

function readPausedPref() {
  try {
    return window.localStorage.getItem(PAUSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writePausedPref(val) {
  try {
    if (val) window.localStorage.setItem(PAUSED_STORAGE_KEY, "1");
    else window.localStorage.removeItem(PAUSED_STORAGE_KEY);
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
}

function getTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function isClassicMode() {
  return document.documentElement.getAttribute("data-ui-style") !== "rpg";
}

function isHomeVisible() {
  const homeView = document.getElementById("homeView");
  return Boolean(homeView && !homeView.classList.contains("hidden"));
}

function getBlockReason() {
  if (mqReducedMotion.matches) return "reduced-motion";
  if (mqMobileOrTouch.matches) return "mobile-or-touch";
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && conn.saveData) return "save-data";
  if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2) {
    return "low-cpu";
  }
  if (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 2) {
    return "low-memory";
  }
  if (!isClassicMode()) return "rpg-mode";
  if (!isHomeVisible()) return "not-home";
  return null;
}

function hasWebGL2() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2", { powerPreference: "low-power" });
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function loadShaderModules() {
  if (!shaderModulesPromise) {
    shaderModulesPromise = Promise.all([
      import("./shader-mount.js"),
      import("./shaders/mesh-gradient.js"),
      import("./get-shader-color-from-string.js"),
      import("./shader-sizing.js"),
    ]).then(([mountMod, meshMod, colorMod, sizingMod]) => ({
      ShaderMount: mountMod.ShaderMount,
      meshGradientFragmentShader: meshMod.meshGradientFragmentShader,
      getShaderColorFromString: colorMod.getShaderColorFromString,
      ShaderFitOptions: sizingMod.ShaderFitOptions,
    }));
  }
  return shaderModulesPromise;
}

function buildUniforms(theme, getShaderColorFromString, ShaderFitOptions) {
  const isDark = theme === "dark";
  const hexColors = PALETTES[isDark ? "dark" : "light"];
  return {
    u_colors: hexColors.map((hex) => getShaderColorFromString(hex)),
    u_colorsCount: hexColors.length,
    u_distortion: isDark ? 0.22 : 0.26,
    u_swirl: isDark ? 0.06 : 0.08,
    u_grainMixer: 0.14,
    u_grainOverlay: isDark ? 0.05 : 0.06,
    u_originX: 0.5,
    u_originY: 0.5,
    u_worldWidth: 0,
    u_worldHeight: 0,
    u_fit: ShaderFitOptions.cover,
    u_scale: 1.08,
    u_rotation: 0,
    u_offsetX: 0,
    u_offsetY: 0,
  };
}

function targetSpeed(theme) {
  if (userPaused) return 0;
  return theme === "dark" ? ACTIVE_SPEED_DARK : ACTIVE_SPEED_LIGHT;
}

function updateToggleButton() {
  const btn = document.getElementById("btnHomeShaderToggle");
  if (!btn) return;
  if (!mount) {
    btn.classList.add("hidden");
    return;
  }
  btn.classList.remove("hidden");
  const label = userPaused ? "הפעל רקע" : "השהה רקע";
  const title = userPaused ? "הפעל תנועה עדינה של רקע הכרטיס" : "השהה תנועה של רקע הכרטיס";
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", title);
  btn.innerHTML = `${userPaused ? ICON_PLAY : ICON_PAUSE}<span>${label}</span>`;
}

function updateDiagnostics() {
  const canvas = mount?.canvasElement || null;
  window.__MIKBATZ_HOME_SHADER__ = {
    active: Boolean(mount),
    reason: activeReason,
    paused: userPaused,
    theme: mountedTheme,
    canvasWidth: canvas ? canvas.width : 0,
    canvasHeight: canvas ? canvas.height : 0,
    pixelCount: canvas ? canvas.width * canvas.height : 0,
  };
}

function disposeShader(reason) {
  const host = document.getElementById("homeHeroShaderHost");
  if (mount) {
    try {
      mount.dispose();
    } catch {
      // Ignore disposal errors if context was already lost.
    }
    mount = null;
    mountedTheme = null;
  }
  if (host) {
    host.classList.remove("is-shader-mounted");
  }
  activeReason = reason;
  updateToggleButton();
  updateDiagnostics();
}

async function syncShaderState() {
  const host = document.getElementById("homeHeroShaderHost");
  if (!host) {
    disposeShader("missing-host");
    return;
  }

  const blockReason = getBlockReason();
  if (blockReason) {
    disposeShader(blockReason);
    return;
  }

  const theme = getTheme();

  if (mount) {
    if (mountedTheme !== theme) {
      try {
        const mods = await loadShaderModules();
        if (!mount) return;
        mount.setUniforms(buildUniforms(theme, mods.getShaderColorFromString, mods.ShaderFitOptions));
        mount.setSpeed(targetSpeed(theme));
        mountedTheme = theme;
      } catch {
        disposeShader("uniform-error");
        return;
      }
    } else {
      mount.setSpeed(targetSpeed(theme));
    }
    activeReason = userPaused ? "active-paused" : "active";
    updateToggleButton();
    updateDiagnostics();
    return;
  }

  if (isMounting) return;
  if (!hasWebGL2()) {
    disposeShader("no-webgl2");
    return;
  }

  isMounting = true;
  try {
    const {
      ShaderMount,
      meshGradientFragmentShader,
      getShaderColorFromString,
      ShaderFitOptions,
    } = await loadShaderModules();

    // Re-check gates after async module import.
    const postReason = getBlockReason();
    if (postReason) {
      disposeShader(postReason);
      return;
    }

    const currentTheme = getTheme();
    const uniforms = buildUniforms(currentTheme, getShaderColorFromString, ShaderFitOptions);

    mount = new ShaderMount(
      host,
      meshGradientFragmentShader,
      uniforms,
      { alpha: false, powerPreference: "low-power" },
      targetSpeed(currentTheme),
      0,
      MIN_PIXEL_RATIO,
      MAX_PIXEL_COUNT
    );
    mountedTheme = currentTheme;
    host.classList.add("is-shader-mounted");
    activeReason = userPaused ? "active-paused" : "active";
    updateToggleButton();
    updateDiagnostics();
  } catch (err) {
    console.warn("Home shader fallback to static background:", err?.message || err);
    disposeShader("webgl-error");
  } finally {
    isMounting = false;
  }
}

function init() {
  const toggleBtn = document.getElementById("btnHomeShaderToggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      userPaused = !userPaused;
      writePausedPref(userPaused);
      if (mount) {
        mount.setSpeed(targetSpeed(getTheme()));
        activeReason = userPaused ? "active-paused" : "active";
        updateToggleButton();
        updateDiagnostics();
      }
    });
  }

  const rootObserver = new MutationObserver(() => {
    void syncShaderState();
  });
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-ui-style"],
  });

  const homeView = document.getElementById("homeView");
  if (homeView) {
    const homeObserver = new MutationObserver(() => {
      void syncShaderState();
    });
    homeObserver.observe(homeView, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  const onMediaChange = () => {
    void syncShaderState();
  };
  mqReducedMotion.addEventListener("change", onMediaChange);
  mqMobileOrTouch.addEventListener("change", onMediaChange);

  // Defer initial WebGL mount slightly so first paint and LCP remain unblocked.
  const start = () => {
    void syncShaderState();
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(start, { timeout: 600 });
  } else {
    window.setTimeout(start, 80);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
