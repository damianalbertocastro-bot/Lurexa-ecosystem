import { ReactNode } from "react";

/**
 * Thin redirect wrapper for legacy `/coach` routes in `learn-web`.
 * Intentionally does NOT mount `CoachBridgeArrival` so single-use product bridge
 * tokens are forwarded intact to `apps/coach-web` instead of being consumed prematurely.
 */
export default function CoachLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
