import AboutSection from "@/components/section/about-section";
import ClientWorkSection from "@/components/section/client-work-section";
import ContactSection from "@/components/section/contact-section";
import HeroSection from "@/components/section/hero-section";
import ProjectsSection from "@/components/section/projects-section";
import WorkSection from "@/components/section/work-section";

export default function Page() {
  return (
    <main className="relative">
      <HeroSection />
      <ProjectsSection />
      <WorkSection />
      <ClientWorkSection />
      <AboutSection />
      <ContactSection />
    </main>
  );
}
