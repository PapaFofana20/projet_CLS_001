// Page d'accueil publique du site Classora.
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { AboutSection } from "@/features/landing/AboutSection";
import { AISection } from "@/features/landing/AISection";
import { CtaSection } from "@/features/landing/CtaSection";
import { FaqSection } from "@/features/landing/FaqSection";
import { FeaturesCarousel } from "@/features/landing/FeaturesCarousel";
import { Hero } from "@/features/landing/Hero";
import { LogoStrip } from "@/features/landing/LogoStrip";
import { SplashScreenLime } from "@/components/SplashScreenLime";

import { StepsBento } from "@/features/landing/StepsBento";
import { TestimonialsSection } from "@/features/landing/TestimonialsSection";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useState } from "react";

// Composant principal de la page.
export default function HomePage() {
  usePageMeta({
    title: "Classora",
    description:
      "Classora digitalise votre école privée au Sénégal : inscriptions, bulletins automatiques et suivi des paiements, du CI à la Terminale.",
    path: "/",
  });

  const { user } = useAuth();
  const navigate = useNavigate();
  const [splashVisible, setSplashVisible] = useState(false);

  // Clic sur le bouton d'entrée dans l'interface : le splash lime s'affiche,
  // puis on bascule vers l'espace approprié une fois le fondu terminé.
  const handleEnterInterface = () => setSplashVisible(true);
  const handleSplashClose = () => {
    setSplashVisible(false);
    navigate(user ? "/app" : "/connexion");
  };

  return (
    <>
      <Hero onEnterInterface={handleEnterInterface} />
      <LogoStrip />
      <AboutSection />
      <FeaturesCarousel />
      <StepsBento />
      <AISection />
      <TestimonialsSection />
      <FaqSection />
      <CtaSection />

      {/* Splash « Interface » : s'affiche au clic sur « Entrer dans l'interface »,
          puis libère la navigation vers l'espace utilisateur. */}
      {splashVisible && (
        <SplashScreenLime visible={splashVisible} onClose={handleSplashClose} />
      )}
    </>
  );
}
