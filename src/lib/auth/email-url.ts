export function getEmailAppUrl(env: NodeJS.ProcessEnv = process.env): string {
  const configuredUrl = env.APP_URL?.trim();
  const vercelUrl = env.VERCEL_URL?.trim();
  const appUrl = configuredUrl
    ? configuredUrl
    : vercelUrl
      ? `https://${vercelUrl}`
      : env.NODE_ENV === "production"
        ? null
        : "http://localhost:3000";

  if (!appUrl) {
    throw new Error("Email link URL is not configured. Set APP_URL to the public application URL.");
  }

  let parsed: URL;
  try {
    parsed = new URL(appUrl);
  } catch {
    throw new Error("Email link URL is invalid. Set APP_URL to an absolute HTTP or HTTPS URL.");
  }

  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Email link URL is invalid. Set APP_URL to an absolute HTTP or HTTPS URL.");
  }
  if (env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    throw new Error("Email link URL must use HTTPS in production.");
  }

  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}
