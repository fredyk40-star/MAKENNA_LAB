import "../src/lib/db/env";
import { getCurrentChildId } from "../src/lib/auth/child-session";

async function main() {
  try {
    const childId = await getCurrentChildId();
    console.log("Current child ID:", childId);
  } catch (e) {
    console.error("Error:", e);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });