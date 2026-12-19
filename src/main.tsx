import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import "./index.css";

// The boundary sits OUTSIDE the app on purpose: a failure in any provider
// (theme, query, auth) must still produce a readable screen and a report,
// instead of a blank page.
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
