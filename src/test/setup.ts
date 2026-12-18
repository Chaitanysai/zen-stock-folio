import "@testing-library/jest-dom";

// Node-environment test files (e.g. the Firestore rules suite) have no
// window; only install the jsdom shims when a DOM is present.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  });

  // jsdom does not implement scrollIntoView; chat-style components call it.
  if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
}

// jsdom does not implement AbortSignal.timeout(), which the provider adapters
// use to bound every upstream call. Provide the standard behaviour so adapter
// tests exercise the real code path instead of a stubbed one.
if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout !== "function") {
  AbortSignal.timeout = (ms: number) => {
    const controller = new AbortController();
    setTimeout(() => {
      controller.abort(new DOMException("The operation timed out.", "TimeoutError"));
    }, ms);
    return controller.signal;
  };
}

// jsdom also omits AbortSignal.any(), which the index-history transport uses to
// combine the caller's cancel signal with its own request timeout. Shim it with
// the same standard semantics so transport tests run the real code path.
if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any !== "function") {
  AbortSignal.any = (signals: AbortSignal[]) => {
    const controller = new AbortController();
    const abort = (reason: unknown) => controller.abort(reason);
    for (const signal of signals) {
      if (signal.aborted) {
        abort(signal.reason);
        break;
      }
      signal.addEventListener("abort", () => abort(signal.reason), { once: true });
    }
    return controller.signal;
  };
}
