import { createBrowserRouter, type RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { ForgotPasswordPage } from "../features/auth/ForgotPasswordPage";
import { GuestOnly } from "../features/auth/GuestOnly";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { RequireAuth } from "../features/auth/RequireAuth";
import { ResetPasswordPage } from "../features/auth/ResetPasswordPage";
import { VerifyEmailPage } from "../features/auth/VerifyEmailPage";
import { LibraryPage } from "../features/library/LibraryPage";
import { MediaDetailPage } from "../features/library/MediaDetailPage";
import { EditMediaPage, NewMediaPage } from "../features/library/MediaFormPage";
import { ProfilePage } from "../features/profile/ProfilePage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { HomePage } from "./HomePage";
import { NotFoundPage } from "./NotFoundPage";

/** Only routes that really exist. New stages add their routes here. */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppShell />,
    children: [
      {
        element: <RequireAuth />, // logged-in pages
        children: [
          { index: true, element: <HomePage /> },
          { path: "library", element: <LibraryPage /> },
          { path: "library/new", element: <NewMediaPage /> },
          { path: "library/:id", element: <MediaDetailPage /> },
          { path: "library/:id/edit", element: <EditMediaPage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "settings", element: <SettingsPage /> },
        ],
      },
      {
        element: <GuestOnly />, // logged-out pages
        children: [
          { path: "login", element: <LoginPage /> },
          { path: "register", element: <RegisterPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
        ],
      },
      // Email links: work whether or not you are logged in.
      { path: "reset-password", element: <ResetPasswordPage /> },
      { path: "verify-email", element: <VerifyEmailPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
