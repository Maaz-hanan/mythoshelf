import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { setCsrfToken, setUnauthenticatedHandler } from "../api/client";
import { server } from "./server";

// jsdom (the fake browser used in tests) has no matchMedia; the animation library asks for it.
if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeAll(() => server.listen({ onUnhandledFrame: "error" })); // unexpected requests fail the test
afterEach(() => {
  cleanup();
  server.resetHandlers();
  setCsrfToken(null); // module-level state must not leak between tests
  setUnauthenticatedHandler(null);
});
afterAll(() => server.close());
