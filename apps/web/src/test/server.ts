import { setupServer } from "msw/node";

/** A fake network layer: tests declare what the "API" answers; no real backend is needed. */
export const server = setupServer();
