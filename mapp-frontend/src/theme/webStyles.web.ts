// Web preview only: page background and focus styles that the phone does not need.
const css = `
html, body { height: 100%; background: #050404; color-scheme: dark; overscroll-behavior: none;
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
#root { height: 100%; display: flex; flex-direction: column; }
[role="button"], [role="tab"], [role="radio"] { cursor: pointer; -webkit-tap-highlight-color: transparent; }
:where(a, button, input, select, textarea, [role="button"], [role="tab"], [role="radio"]):focus-visible {
  outline: 2px solid #d8b47c; outline-offset: 2px; }
input, textarea { outline: none; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;
    scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
}`;

export function applyWebStyles() {
  if (document.getElementById("dekantce-web")) return;
  const style = document.createElement("style");
  style.id = "dekantce-web";
  style.textContent = css;
  document.head.appendChild(style);
}
