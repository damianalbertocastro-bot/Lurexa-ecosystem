import type { Instrumentation } from "next";

export function register() {
  // Server instance lifecycle hook for Lurexa admin-portal observability
}

export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const digest =
    typeof err === "object" && err !== null && "digest" in err
      ? String((err as { digest?: unknown }).digest ?? "")
      : undefined;
  const message = err instanceof Error ? err.message : "Unhandled server request error";

  console.error(
    JSON.stringify({
      event: "next.request_error",
      surface: "admin-portal",
      timestamp: new Date().toISOString(),
      method: request.method,
      path: request.path.split("?")[0],
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
      digest: digest || undefined,
      message: message.slice(0, 240),
    }),
  );
};
