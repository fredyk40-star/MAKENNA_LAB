import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Mathematics Games – 123 Numbers World",
  description: "Play the counting and number games in the unified student games experience.",
};

export default function NumberGamesPage() {
  redirect("/student/games");
}
