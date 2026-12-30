import { createContext, useContext } from "react";

/**
 * Vrai quand le splash de l'accueil est terminé (ou absent, sur les autres pages).
 * Permet au carrousel du héros de ne démarrer qu'une fois le splash retiré.
 */
export const SplashDoneContext = createContext(true);

/** Indique si le splash de l'accueil a fini son animation de sortie. */
export function useSplashDone(): boolean {
  return useContext(SplashDoneContext);
}
