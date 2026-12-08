// Appearance: theme (dark / light / follow the device), accent colour and reduced motion.
// CSS tokens for both themes live at the top of style.css. All of this is per-DEVICE (localStorage),
// not per-account, so it also applies on the login page's neighbours before anyone signs in.
// Switching theme plays an expanding-circle reveal, anchored to whatever was clicked, using the
// View Transitions API where the browser supports it; otherwise the theme just swaps instantly.
const THEME_KEY = "stackzen.theme";   // "dark" | "light" | "system"
const ACCENT_KEY = "stackzen.accent"; // "#RRGGBB" -- unset = the default indigo
const MOTION_KEY = "stackzen.motion"; // "reduce" | "full"

// Every accent keeps white text readable on top of it.
const ACCENT_CHOICES = [
  { name: "Indigo", hex: "#3F48CC" },
  { name: "Teal", hex: "#0F766E" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Orange", hex: "#C2410C" },
  { name: "Green", hex: "#15803D" },
];
const DEFAULT_ACCENT = ACCENT_CHOICES[0].hex;

const systemPrefersDark = matchMedia("(prefers-color-scheme: dark)");

function readPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
}
function writePref(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (e) {}
}

/* ---------- theme ---------- */
function getThemeMode() {
  const saved = readPref(THEME_KEY, "dark");
  return saved === "light" || saved === "system" ? saved : "dark";
}

function resolveTheme(mode) {
  if (mode === "system") return systemPrefersDark.matches ? "dark" : "light";
  return mode === "light" ? "light" : "dark";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const icon = document.getElementById("theme-icon");
  const btn = document.getElementById("theme-toggle");
  if (icon) icon.textContent = theme === "dark" ? "dark_mode" : "light_mode"; // icon shows current mode
  if (btn) btn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}

function motionIsReduced() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
}

/* Pick "dark", "light" or "system". originEl is the element the reveal circle grows from. */
function setThemeMode(mode, originEl) {
  writePref(THEME_KEY, mode);
  const next = resolveTheme(mode);
  const commit = () => {
    applyTheme(next);
    document.dispatchEvent(new CustomEvent("stackzen:themechange")); // Settings page keeps its buttons in sync
  };

  const supportsViewTransition = typeof document.startViewTransition === "function";
  if (document.documentElement.dataset.theme === next || !supportsViewTransition || motionIsReduced()) {
    commit();
    return;
  }

  const rect = originEl ? originEl.getBoundingClientRect() : null;
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  const transition = document.startViewTransition(commit);
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 550, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }
    );
  }).catch(() => {});
}

// The round button in the top bar: flips between light and dark (and so leaves "follow device").
function toggleLightMode(event) {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setThemeMode(next, event && event.currentTarget);
}

/* ---------- accent colour ---------- */
function applyAccent(hex) {
  if (/^#[0-9a-f]{6}$/i.test(hex || "")) document.documentElement.style.setProperty("--accent", hex);
  else document.documentElement.style.removeProperty("--accent");
}
function getAccent() {
  const saved = readPref(ACCENT_KEY, "");
  return /^#[0-9a-f]{6}$/i.test(saved) ? saved : DEFAULT_ACCENT;
}
function setAccent(hex) {
  writePref(ACCENT_KEY, hex);
  applyAccent(hex);
}

/* ---------- reduced motion ---------- */
function applyMotion(mode) {
  if (mode === "reduce") document.documentElement.setAttribute("data-motion", "reduce");
  else document.documentElement.removeAttribute("data-motion");
}
function getMotion() { return readPref(MOTION_KEY, "full") === "reduce" ? "reduce" : "full"; }
function setMotion(mode) {
  writePref(MOTION_KEY, mode);
  applyMotion(mode);
}

(function initAppearance() {
  applyTheme(resolveTheme(getThemeMode()));
  applyAccent(readPref(ACCENT_KEY, ""));
  applyMotion(getMotion());
  document.getElementById("theme-toggle")?.addEventListener("click", toggleLightMode);

  // "Follow device": react when the OS flips between light and dark.
  systemPrefersDark.addEventListener("change", () => {
    if (getThemeMode() !== "system") return;
    applyTheme(resolveTheme("system"));
    document.dispatchEvent(new CustomEvent("stackzen:themechange"));
  });

  // Another tab changed an appearance setting.
  window.addEventListener("storage", (e) => {
    if (e.key === THEME_KEY) { applyTheme(resolveTheme(getThemeMode())); document.dispatchEvent(new CustomEvent("stackzen:themechange")); }
    if (e.key === ACCENT_KEY) applyAccent(readPref(ACCENT_KEY, ""));
    if (e.key === MOTION_KEY) applyMotion(getMotion());
  });
})();