// Hero principal de la page d'accueil avec carrousel d'images synchronisé

import { useEffect, useState, type ReactNode } from "react";
import { Container } from "@/components/layout/Container";
import { ArrowButton } from "@/components/ui/ArrowButton";
import { cn } from "@/utils/cn";

import { heroSlides } from "@/data/landing";

// Défilement lent et continu : chaque diapositive (image + titre) reste 12 s,
// avec 2,2 s de fondu croisé et d'apparition progressive synchronisés.
const SLIDE_DURATION = 12000;

/** Met en valeur les mots-clés en lime sans modifier un seul caractère du titre. */
function renderHighlightedTitle(text: string, words: string[] = []): ReactNode {
  if (!words.length) return text;
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const targets = new Set(words.map((word) => word.toLowerCase()));
  return text.split(pattern).map((part, index) =>
    targets.has(part.toLowerCase()) ? <span key={index} className="text-lime">{part}</span> : part,
  );
}

interface HeroProps {
  /** Clic sur le bouton d'entrée dans l'interface : ouvre le splash lime. */
  onEnterInterface?: () => void;
}

export function Hero({ onEnterInterface }: HeroProps = {}) {
  // Index unique : il pilote à la fois l'image visible, le titre et l'indicateur.
  // Le modulo garantit une boucle infinie, sans jamais s'arrêter.
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setActive((current) => (current + 1) % heroSlides.length);
    }, SLIDE_DURATION);
    return () => window.clearTimeout(id);
  }, [active]);

  // Toutes les images ont leur source dès le départ : aucune ne peut manquer
  // au moment où son titre s'affiche. Préchauffage du cache en arrière-plan
  // pour que le fondu soit immédiat dès la première rotation.
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      heroSlides.forEach((slide) => {
        const img = new Image();
        img.src = slide.src;
      });
    };
    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(run, { timeout: 3500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }
    const timeoutId = window.setTimeout(run, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const activeSlide = heroSlides[active];

  return (
    <section className="mt-hero-top mb-hero-bottom">
      <Container>
        <div className="relative flex min-h-[720px] flex-col justify-end overflow-hidden rounded-3xl bg-forest sm:min-h-[640px] lg:min-h-[540px]">
          {heroSlides.map((slide, index) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              aria-hidden={index !== active}
              width={2000}
              height={1125}
              loading={index === 0 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "low"}
              decoding="async"
              className={cn(
                "absolute inset-0 size-full object-cover object-center transition-opacity duration-[2200ms] ease-[cubic-bezier(0.23,1,0.32,1)]",
                index === active ? "opacity-100" : "opacity-0",
              )}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/70 to-forest/30" aria-hidden="true" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest/80 via-transparent to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 top-0 h-nav-clearance bg-gradient-to-b from-forest/85 via-forest/55 to-transparent" aria-hidden="true" />

          <div className="relative z-10 grid gap-8 px-6 pb-6 pt-nav-clearance sm:px-10 sm:pb-10 lg:px-14 lg:pb-14">
            <div className="max-w-3xl animate-fade-up">
              <h1 key={active} id="hero-title" className="animate-hero-slide text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {renderHighlightedTitle(activeSlide.title, activeSlide.highlights)}
              </h1>
              <div className="mt-8 flex flex-wrap gap-3">
                <ArrowButton to="/fonctionnalites" tone="lime">
                  Voir les fonctionnalités
                </ArrowButton>
                {onEnterInterface ? (
                  <ArrowButton tone="white" onClick={onEnterInterface}>
                    Entrer dans l'interface
                  </ArrowButton>
                ) : null}
              </div>
            </div>
          </div>

          <div className="absolute bottom-10 right-10 z-10 hidden items-center gap-2 sm:flex lg:bottom-14 lg:right-14" role="tablist" aria-label="Images du carrousel">
            {heroSlides.map((slide, index) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-label={`Image ${index + 1} sur ${heroSlides.length}`}
                aria-selected={index === active}
                onClick={() => setActive(index)}
                className={cn(
                  "h-1.5 rounded-full transition-[width,background-color] duration-700 ease-out",
                  index === active ? "w-8 bg-lime" : "w-3 bg-white/50 hover:bg-white/80",
                )}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
