// Presentation de la prise en main en cinq etapes.

import { Reveal } from "@/components/ui/Reveal";
import { steps } from "@/data/landing";
import { cn } from "@/utils/cn";

/** Grille bento « Comment ça marche » : cinq étapes, la dernière carte est large. */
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
          const last = i === steps.length - 1;
          return (
            <Reveal key={s.id} delay={i * 90} className={last ? "md:col-span-2" : ""}>
              <article className={cn("group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-7 border-2 border-forest/10 shadow-pop", last ? "min-h-[260px] bg-lime text-forest md:flex-row md:items-center md:gap-10 md:p-10" : "min-h-[300px] bg-lime text-forest")}>
                <div className={last ? "relative z-10 max-w-xl" : "relative z-10"}>
                  <div className="mb-8 flex items-center justify-between md:mb-6">
                    <span className="text-6xl font-extrabold tracking-tighter opacity-20">0{i + 1}</span>
                  </div>
                  <h3 className="text-2xl font-bold">{s.title}</h3>
                  <p className={cn("mt-3 text-sm leading-relaxed", last ? "text-forest" : "text-neutral-700")}>{s.text}</p>
                </div>
                
              </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
