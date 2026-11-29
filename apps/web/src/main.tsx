import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { ToastProvider } from "./components/ui/ToastProvider";
import { installAuthWiring } from "./features/auth/session";
import { queryClient } from "./lib/queryClient";
import { createAppRouter } from "./routes/router";
import "./styles/index.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error('Root element "#root" not found in index.html');

installAuthWiring(queryClient); // a 401 anywhere means "logged out"
const router = createAppRouter();

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* "user" = respect the operating system's "reduce motion" setting everywhere. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
