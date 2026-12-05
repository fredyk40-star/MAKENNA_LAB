import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Alphabet Games – ABC Learning World",
  description: "Play the alphabet games in the unified student games experience.",
};

export default function GamesPage() {
  redirect("/student/games");
}
