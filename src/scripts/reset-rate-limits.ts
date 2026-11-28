import { resetRateLimits } from "@/lib/security/rate-limit";

/**
 * Clears all in-memory rate-limit buckets.
 *
 *   npm run reset:rate-limits
 */

resetRateLimits();
console.log("Rate limit buckets reset.");
