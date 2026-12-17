import { Hero } from '../components/landing/Hero.jsx';
import { ProblemSection } from '../components/landing/ProblemSection.jsx';
import { HowItWorks } from '../components/landing/HowItWorks.jsx';
import { CapabilityStrip } from '../components/landing/CapabilityStrip.jsx';
import { LeversSection } from '../components/landing/LeversSection.jsx';
import { Boundaries } from '../components/landing/Boundaries.jsx';
import { FaqSection } from '../components/landing/FaqSection.jsx';
import { FinalCta } from '../components/landing/FinalCta.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function LandingPage() {
  useDocumentTitle();

  return (
    <div className="bg-background">
      <Hero />
      <ProblemSection />
      <HowItWorks />
      <CapabilityStrip />
      <LeversSection />
      <Boundaries />
      <FaqSection />
      <FinalCta />
    </div>
  );
}
