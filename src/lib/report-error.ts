// Logs client-side errors caught by the root error boundary. Replace/extend this
// with your own error-tracking service (Sentry, etc.) if you want remote reporting.
export function reportClientError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  console.error(error, {
    route: window.location.pathname,
    ...context,
  });
}
