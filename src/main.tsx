import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./index.css";
import { startAccentSync } from "./hooks/useAccent.ts";

// Resolve a returning user before first paint. Index retires the legacy key.
try {
  const saved = localStorage.getItem("theme");
  const legacy = localStorage.getItem("zf-dark");
  let choice = saved;
  if (saved !== "light" && saved !== "dark" && saved !== "system") {
    choice = legacy === "1" ? "dark" : legacy === "0" ? "light" : null;
    if (choice) localStorage.setItem("theme", choice);
    else if (saved !== null) localStorage.removeItem("theme");
  }
  const dark = choice === "dark" || (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.add(dark ? "dark" : "light");
} catch {
  document.documentElement.classList.add("light");
}

// Accent after the theme class, so the first paint already has both.
startAccentSync();

// The boundary sits OUTSIDE the app on purpose: a failure in any provider
// (theme, query, auth) must still produce a readable screen and a report,
// instead of a blank page.
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
