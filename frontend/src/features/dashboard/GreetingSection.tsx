// Section de bienvenue du tableau de bord : carte premium vert profond,
// salutation mise en valeur, date et repères de l'école en pastilles discrètes.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import { useCurrentUser } from "@/context/AuthContext";
import { useSchool } from "@/context/SchoolContext";
import { ROLE_LABELS } from "@/utils/permissions";
import { GreetingCarousel3D } from "./GreetingCarousel3D";

/** Salutation selon l'heure locale : Bonjour jusqu'à 14h59, Bonsoir à partir de 15h. */
export function greetingOf(hour: number): string {
  return hour < 15 ? "Bonjour" : "Bonsoir";
}

const ROLE_HINTS: Record<string, string> = {
  directeur: "Voici l'état de votre école aujourd'hui — effectifs, paiements et résultats.",
  econome: "Suivez les encaissements et les échéances à relancer aujourd'hui.",
  secretaire: "Votre journée administrative en un coup d'œil.",
  surveillant: "Vie scolaire : absences, retards et incidents à suivre aujourd'hui.",
  instituteur: "Retrouvez vos classes, vos matières et vos notes à saisir.",
  professeur: "Retrouvez vos classes, vos matières et vos notes à saisir.",
  eleve: "Bonne journée d'école — retrouvez vos notes et vos prochaines échéances.",
  parent: "Suivez les résultats et les paiements de vos élèves en un coup d'œil.",
};

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Carte d'accueil du tableau de bord. */
export function GreetingSection({ studentMatricule }: { studentMatricule?: string } = {}) {
  const user = useCurrentUser();
  const { schoolName, settings, school } = useSchool();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const fullName = user.firstName?.trim() || "bienvenue";
  const dateLabel = capitalize(
    new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(now),
  );
  const timeLabel = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(now);
  const hint = ROLE_HINTS[user.role] ?? "Bienvenue sur votre espace.";

  const showSchoolMatricule = Boolean(school?.matricule) && !studentMatricule;

  return (
    <section
      aria-label="Bienvenue"
      className="relative mb-6 overflow-hidden rounded-[1.75rem] text-white shadow-[0_24px_50px_-24px_rgba(5,38,20,0.8)] sm:rounded-[2rem]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 88% 8%, rgba(92, 205, 126, 0.28), transparent 42%), linear-gradient(135deg, #0E4028 0%, #0C3521 50%, #082718 100%)",
      }}
    >
      {/* halo discret et arcs décoratifs : purement visuels */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full border border-white/[0.06]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-6 size-40 rounded-full border border-lime/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-16 size-52 rounded-full bg-lime/[0.06] blur-3xl" />

      <div className="relative p-5 sm:p-7">
        <div className="relative pr-[5.75rem] sm:pr-44">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-lime">
            Espace {ROLE_LABELS[user.role] ?? ""}
          </p>
          <h2 className="mt-3 flex flex-col items-start gap-0.5 text-[28px] font-extrabold leading-[1.06] tracking-[-0.035em] sm:flex-row sm:items-baseline sm:gap-2 sm:text-[40px]">
            <span>{greetingOf(now.getHours())},</span>
            <span className="break-words text-lime">{fullName}</span>
          </h2>
          {(showSchoolMatricule && school?.matricule) || studentMatricule ? (
            <div className="mt-1.5 sm:mt-2">
              {showSchoolMatricule && school?.matricule && (
                <span className="block text-sm font-bold tracking-wider text-lime">
                  Matricule de l'école : {school.matricule}
                </span>
              )}
              {studentMatricule && (
                <span className="block mt-0.5 sm:mt-1 text-sm font-bold tracking-wider text-lime">
                  Matricule : {studentMatricule}
                </span>
              )}
            </div>
          ) : null}
          <GreetingCarousel3D className="absolute -top-3 right-0 size-28 sm:-top-5 sm:size-40" />
        </div>

        <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-white/70 sm:text-sm">{hint}</p>

        <p className="mt-4 flex items-center gap-2 text-xs font-medium text-white/80 sm:text-[13px]">
          <Icon name="calendar_month" className="text-[18px] text-lime" />
          <span>{dateLabel} · {timeLabel}</span>
        </p>

        {(schoolName || settings?.schoolYear) && (
          <div className="mt-5 flex flex-col gap-2 min-[380px]:flex-row">
            {schoolName && (
              <Link
                to="/app/parametres"
                className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10 backdrop-blur-sm transition hover:bg-white/[0.12]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
                  <Icon name="school" className="text-[19px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/50">Établissement</span>
                  <span className="line-clamp-2 text-xs font-bold leading-tight text-white">{schoolName}</span>
                </span>
                <Icon name="chevron_right" className="shrink-0 text-[18px] text-white/35 transition group-hover:translate-x-0.5" />
              </Link>
            )}
            {settings?.schoolYear && (
              <Link
                to="/app/parametres"
                className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-white/[0.07] px-3 py-2.5 ring-1 ring-white/10 backdrop-blur-sm transition hover:bg-white/[0.12]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
                  <Icon name="event" className="text-[19px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/50">Année scolaire</span>
                  <span className="block truncate text-xs font-bold text-white">{settings.schoolYear}</span>
                </span>
                <Icon name="chevron_right" className="shrink-0 text-[18px] text-white/35 transition group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
