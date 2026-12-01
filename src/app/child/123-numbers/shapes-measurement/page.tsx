import type { Metadata } from "next";

import { requireChildPageUser } from "@/lib/auth/child-page-guard";
import ShapesMeasurement from "./shapes-measurement";

export const metadata: Metadata = {
  title: "Shapes & Measurement – 123 Numbers World",
  description: "Explore 2D and 3D shapes, compare measurements, and measure with blocks.",
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ShapesMeasurementPage() {
  await requireChildPageUser();
  return <ShapesMeasurement />;
}
