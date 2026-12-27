import { Reveal } from "@/components/ui/Reveal";

export function AISection() {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-gutter py-20" aria-labelledby="ai-title">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <Reveal>
          <img
            src="/images/classora-ai-mascot.png"
            alt="Mascotte robot éducative Classora IA"
            className="h-auto w-full max-w-md mx-auto"
            loading="lazy"
          />
        </Reveal>
        <Reveal delay={120}>
          <div>
            <h2 id="ai-title" className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              Classora <span className="text-forest-500">IA</span> : votre assistant intelligent.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-neutral-700">
              Classora intègre une intelligence artificielle pour accompagner la direction, les enseignants et les familles : rédaction de bulletins, analyses de résultats, suggestions pédagogiques et réponses instantanées, le tout dans l'interface de votre école.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}