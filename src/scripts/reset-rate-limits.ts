import { resetRateLimits } from "@/lib/security/rate-limit";

/**
 * Clears persisted rate-limit buckets.
 *
 *   npm run reset:rate-limits
 */

async function main() {
  await resetRateLimits();
  console.log("Rate limit buckets reset.");
}

void main();
