import { motion } from "motion/react";
import { Link } from "react-router";
import { useSession } from "../features/auth/session";
import { HealthStatus } from "../features/status/HealthStatus";

export function HomePage() {
  const session = useSession();
  const name = session.data?.user.displayName;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-8"
    >
      <div className="space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight">
          {name ? `Welcome, ${name}` : "MythoShelf"}
        </h1>
        <p className="max-w-prose text-lg text-ink-muted">
          Your personal library of movies, shows, anime, manga and manhwa.
        </p>
        <p className="max-w-prose text-sm text-ink-muted">
          Keep track of what you watch and read, and rate it.{" "}
          <Link to="/library" className="underline">
            Open your library
          </Link>
        </p>
      </div>

      <HealthStatus />
    </motion.div>
  );
}
