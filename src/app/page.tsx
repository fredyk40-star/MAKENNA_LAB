import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { Hero } from "@/components/shared/sections/Hero";
import { HowItWorks } from "@/components/shared/sections/HowItWorks";
import { Explore } from "@/components/shared/sections/Explore";
import { ParentsSection } from "@/components/shared/sections/ParentsSection";
import { FAQAndCta } from "@/components/shared/sections/FAQAndCta";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar />
      <main className="flex-1 bg-background pt-16">
        <Hero />
        <HowItWorks />
        <Explore />
        <ParentsSection />
        <FAQAndCta />
      </main>
      <Footer />
    </div>
  );
}
