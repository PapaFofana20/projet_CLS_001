import { Reveal } from "@/components/ui/Reveal";

// Même composition que la section mission sous le hero de la page À propos :
// carte lime pâle tramée, titre centré avec le logo, texte centré et image
// pleine largeur posée en bas.
export function AISection() {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-gutter py-20" aria-labelledby="ai-title">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-lime-pale px-6 pt-12 text-center sm:pt-14 md:pt-16">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-50 [background-image:radial-gradient(#c6f068_1.5px,transparent_1.5px)] [background-size:18px_18px]"
          />
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-1/2 size-[420px] -translate-x-1/2 translate-y-1/3 rounded-full bg-lime/40 blur-2xl md:size-[560px]"
          />
          <div className="relative">
            <h2 id="ai-title" className="mx-auto max-w-3xl text-center text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              <img
                src="/images/logo-dark.webp"
                alt="Classora"
                width={240}
                height={52}
                className="inline-block h-[0.85em] w-auto align-[-0.1em]"
              />{" "}
              <span className="font-extrabold text-forest-500">IA</span> : L'intelligence qui fait grandir votre école.
            </h2>
            <p className="text-justify-prose mt-8 max-w-3xl mx-auto text-lg leading-relaxed text-neutral-700 sm:mt-10 md:mt-12">
              Classora intègre une intelligence artificielle qui simplifie le quotidien des établissements scolaires : elle aide la direction à analyser les performances, accompagne les enseignants dans la préparation des cours, la rédaction des bulletins et la création d'exercices adaptés, et facilite l'accès aux informations scolaires. Des réponses instantanées et des suggestions intelligentes vous font gagner du temps pour vous concentrer sur l'essentiel : la réussite des élèves.
            </p>
          </div>
          <img
            src="/images/classora-ai-mascot.png"
            alt="Mascotte robot éducative Classora IA"
            width={1230}
            height={1279}
            loading="lazy"
            decoding="async"
            className="relative mx-auto mt-8 block h-auto w-[calc(100%-2rem)] max-w-[300px] sm:h-72 sm:w-auto sm:max-w-none md:h-[380px] lg:h-[520px]"
          />
        </div>
      </Reveal>
    </section>
  );
}
