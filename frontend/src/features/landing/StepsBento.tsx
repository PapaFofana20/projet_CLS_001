// Presentation de la prise en main en cinq etapes.

import { Reveal } from "@/components/ui/Reveal";
import { steps } from "@/data/landing";
import { cn } from "@/utils/cn";

/** Grille bento « Comment ça marche » : 5 étapes en 3 colonnes. */
export function StepsBento() {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-gutter pb-20" aria-labelledby="steps-title">
      <Reveal>
        <div className="mb-10 text-center">
          <h2 id="steps-title" className="mx-auto max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Opérationnel en <span className="text-forest-500">5 étapes</span>.
          </h2>
        </div>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => {
          return (
            <Reveal key={s.id} delay={i * 90}>
              <article className={cn("group relative flex flex-col justify-between overflow-hidden rounded-3xl p-7 border-2 border-forest/10 shadow-pop bg-lime text-forest md:flex-row md:items-center md:gap-10 md:p-10 min-h-[300px]")}>
                <div className="relative z-10">
                  <div className="mb-8 flex items-center justify-between md:mb-6">
                    <span className="text-6xl font-extrabold tracking-tighter opacity-20">0{s.id}</span>
                  </div>
                  <h3 className="text-2xl font-bold">{s.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-forest">{s.text}</p>
                </div>
                
              </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
