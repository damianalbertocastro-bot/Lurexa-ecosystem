import { AppLoadingState } from "@lurexa/ui/AppLoadingState";

export default function InsightLoading() {
  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen bg-[var(--lx-canvas)] py-12">
      <AppLoadingState product="insight" />
    </main>
  );
}
