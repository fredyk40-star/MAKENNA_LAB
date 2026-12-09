import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { Hero } from "@/components/shared/sections/Hero";
import { About } from "@/components/shared/sections/About";
import { LearningEnvironments } from "@/components/shared/sections/LearningEnvironments";
import { Labs } from "@/components/shared/sections/Labs";
import { Curriculum } from "@/components/shared/sections/Curriculum";
import { HowItWorks } from "@/components/shared/sections/HowItWorks";
import { AILab } from "@/components/shared/sections/AILab";
import { ParentBenefits } from "@/components/shared/sections/ParentBenefits";
import { TrustSafety } from "@/components/shared/sections/TrustSafety";
import { Features } from "@/components/shared/sections/Features";
import { FAQ } from "@/components/shared/sections/FAQ";
import { CTASection } from "@/components/shared/sections/CTASection";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-[var(--makenna-safe-top)] text-foreground">
      <Navbar />
      <main className="flex-1 bg-background">
        <Hero />
        <About />
        <LearningEnvironments />
        <Labs />
        <Curriculum />
        <HowItWorks />
        <AILab />
        <ParentBenefits />
        <TrustSafety />
        <Features />
        <FAQ />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
