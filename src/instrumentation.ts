import type { Instrumentation } from "next";

/**
 * Every server error, as one line in Vercel's logs. Messages can hold what
 * someone wrote, so only the error's kind, the page and Next.js's digest go in.
 * The digest is what the user's error screen hides, so the two can be matched.
 */
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  const { name = "Error", digest } = error as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: "error",
      kind: name,
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      route: context.routePath,
      type: context.routeType,
    }),
  );
};
