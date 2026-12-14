import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./styles/features.css";
import "./styles/continuity.css";
import "./styles/interactions.css";

// Browser chrome follows the saved theme even when it differs from the OS.
const root = document.documentElement;
const themeColors = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
const syncChrome = () => {
  const scheme = root.classList.contains("dark") ? "dark" : "light";
  themeColors.forEach(meta => {
    meta.media = meta.dataset.scheme === scheme ? "all" : "not all";
  });
};
themeColors.forEach(meta => {
  meta.dataset.scheme = meta.media.includes("dark") ? "dark" : "light";
});
syncChrome();
const observer = new MutationObserver(syncChrome);
observer.observe(root, { attributes: true, attributeFilter: ["class"] });
import.meta.hot?.dispose(() => observer.disconnect());

createRoot(document.getElementById("root")!).render(<App />);
