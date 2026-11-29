import { motion } from "motion/react";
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
        <h1 className="text-4xl font-semibold tracking-tight">{name ? `Welcome, ${name}` : "MythoShelf"}</h1>
        <p className="max-w-prose text-lg text-ink-muted">
          Your personal library of movies, shows, anime, manga and manhwa.
        </p>
        <p className="max-w-prose text-sm text-ink-muted">
          Your account is ready. The library itself arrives in the next stages, so there is nothing to track yet.
        </p>
      </div>

      <HealthStatus />
    </motion.div>
  );
}
