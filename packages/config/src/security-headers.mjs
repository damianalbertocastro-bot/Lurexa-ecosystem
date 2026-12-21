/* global process */
/**
 * Shared HTTP security headers builder for all Lurexa Next.js 16 applications.
 * Written as plain ESM (.mjs) so both next.config.ts and next.config.mjs/.js
 * can import it directly without TypeScript compilation overhead.
 */

/**
 * @typedef {Object} LurexaSecurityHeaderOptions
 * @property {boolean} [allowMicrophone]
 * @property {boolean} [allowGeminiLiveWs]
 * @property {boolean} [allowPaddle]
 * @property {boolean} [allowStripe]
 */

/**
 * @param {LurexaSecurityHeaderOptions} [options]
 * @returns {Array<{ key: string; value: string }>}
 */
export function buildLurexaSecurityHeaderList(options = {}) {
  const {
    allowMicrophone = false,
    allowGeminiLiveWs = false,
    allowPaddle = false,
    allowStripe = false,
  } = options;

  const permissionsPolicy = [
    "camera=()",
    "geolocation=()",
    "payment=()",
    "usb=()",
    allowMicrophone ? "microphone=(self)" : "microphone=()",
  ].join(", ");

  const allowLocalEmulators =
    typeof process !== "undefined" &&
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true";

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    "https://apis.google.com",
    "https://accounts.google.com",
    "https://static.cloudflareinsights.com",
    ...(allowPaddle ? ["https://cdn.paddle.com", "https://sandbox-cdn.paddle.com"] : []),
    ...(allowStripe ? ["https://js.stripe.com"] : []),
  ].join(" ");

  const connectSrc = [
    "'self'",
    "https://*.lurexa.org",
    "https://*.workers.dev",
    "https://*.googleapis.com",
    "https://*.firebaseio.com",
    "https://*.firebaseapp.com",
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://firestore.googleapis.com",
    "https://*.r2.dev",
    "https://*.cloudflarestorage.com",
    "https://cloudflareinsights.com",
    ...(allowLocalEmulators
      ? [
          "http://127.0.0.1:9099",
          "http://localhost:9099",
          "http://127.0.0.1:8080",
          "http://localhost:8080",
          "ws://127.0.0.1:*",
          "ws://localhost:*",
        ]
      : []),
    ...(allowGeminiLiveWs ? ["wss://generativelanguage.googleapis.com"] : []),
    ...(allowPaddle
      ? [
          "https://api.paddle.com",
          "https://sandbox-api.paddle.com",
          "https://checkout-service.paddle.com",
          "https://*.paddle.com",
        ]
      : []),
    ...(allowStripe ? ["https://api.stripe.com"] : []),
  ].join(" ");

  const frameSrc = [
    "'self'",
    "https://*.firebaseapp.com",
    "https://accounts.google.com",
    ...(allowPaddle
      ? [
          "https://buy.paddle.com",
          "https://sandbox-buy.paddle.com",
          "https://checkout.paddle.com",
          "https://*.paddle.com",
        ]
      : []),
    ...(allowStripe ? ["https://js.stripe.com", "https://checkout.stripe.com"] : []),
  ].join(" ");

  const formAction = [
    "'self'",
    ...(allowPaddle ? ["https://buy.paddle.com", "https://sandbox-buy.paddle.com"] : []),
    ...(allowStripe ? ["https://checkout.stripe.com"] : []),
  ].join(" ");

  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    "https://*.googleusercontent.com",
    "https://*.lurexa.org",
    "https://*.r2.dev",
    "https://*.firebasestorage.app",
    ...(allowPaddle ? ["https://*.paddle.com"] : []),
  ].join(" ");

  const styleSrc = [
    "'self'",
    "'unsafe-inline'",
    "https://fonts.googleapis.com",
    ...(allowPaddle ? ["https://cdn.paddle.com", "https://sandbox-cdn.paddle.com"] : []),
  ].join(" ");

  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `form-action ${formAction}`,
    `img-src ${imgSrc}`,
    "media-src 'self' data: blob: https://*.lurexa.org https://*.r2.dev https://*.firebasestorage.app",
    "font-src 'self' data: https://fonts.gstatic.com",
    `style-src ${styleSrc}`,
    `script-src ${scriptSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    "worker-src 'self' blob:",
  ].join("; ");

  return [
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
    {
      key: "X-Content-Type-Options",
      value: "nosniff",
    },
    {
      key: "X-Frame-Options",
      value: "DENY",
    },
    {
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    },
    {
      key: "Permissions-Policy",
      value: permissionsPolicy,
    },
    {
      key: "Content-Security-Policy",
      value: csp,
    },
  ];
}

/**
 * Returns a Next.js `headers()` route rule list applying Lurexa security headers globally.
 * @param {LurexaSecurityHeaderOptions} [options]
 * @returns {Array<{ source: string; headers: Array<{ key: string; value: string }> }>}
 */
export function createLurexaSecurityHeaders(options = {}) {
  return [
    {
      source: "/(.*)",
      headers: buildLurexaSecurityHeaderList(options),
    },
  ];
}
