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
            <h2 id="ai-title" className="text-3xl font-extrabold tracking-tight sm:text-5xl flex items-center gap-2">
              <img
                src="/images/logo-mark-lime.svg"
                alt="Logo Classora"
                className="h-6 w-auto"
              />{/* Classora logo */}
              <span className="text-forest-green font-bold">IA</span>{/* IA en vert forêt */}
              : L'intelligence qui fait grandir votre école
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-neutral-700">
              Classora intègre une intelligence artificielle conçue pour simplifier le quotidien des établissements scolaires et accompagner chaque acteur dans ses missions. Elle assiste la direction dans le suivi et l'analyse des performances, aide les enseignants à préparer leurs cours, rédiger des bulletins et proposer des exercices adaptés, tout en facilitant l'accès aux informations scolaires. Grâce à des réponses instantanées, des analyses pertinentes et des suggestions intelligentes, elle vous fait gagner du temps et vous permet de vous concentrer sur l'essentiel : la réussite des élèves.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}