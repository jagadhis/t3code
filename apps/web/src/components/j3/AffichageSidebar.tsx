import * as Schema from "effect/Schema";
import { useGT, useMessages } from "gt-react";
import { ChevronRightIcon, CloudIcon } from "lucide-react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { updateClientSettings, useClientSettings } from "../../hooks/useSettings";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../ui/menu";
import { CollapsibleSectionHeader } from "../ui/collapsible-section-header";
import { COULEURS_NUAGE } from "./affichageSidebar.logic";

const Choix = Schema.Record(Schema.String, Schema.String);
const AUCUN_CHOIX: Readonly<Record<string, string>> = {};

export const useCouleursChoisies = () =>
  useLocalStorage("j3.sidebar.couleursMachines", AUCUN_CHOIX, Choix);
export const useNomsMachines = () =>
  useLocalStorage("j3.sidebar.nomsMachines", false, Schema.Boolean);

const Sections = Schema.Array(Schema.String);
const AUCUNE_SECTION: ReadonlyArray<string> = [];
export function useSectionsRepliees() {
  const [repliees, setRepliees] = useLocalStorage(
    "j3.sidebar.sectionsRepliees",
    AUCUNE_SECTION,
    Sections,
  );
  const basculer = (id: string) =>
    setRepliees((avant) =>
      avant.includes(id) ? avant.filter((autre) => autre !== id) : [...avant, id],
    );
  return [repliees, basculer] as const;
}

const Pastille = ({ couleur }: { readonly couleur: string | undefined }) => (
  <span
    aria-hidden
    className="size-2.5 shrink-0 rounded-full"
    style={{ backgroundColor: couleur }}
  />
);

/** Bascule entre l'inbox et les dossiers de projets. */
export function BasculeVue() {
  const gt = useGT();
  const parProjet = useClientSettings((reglages) => reglages.boringSidebarEnabled);
  return (
    <div
      role="group"
      aria-label={gt`Sidebar view`}
      className="mt-1.5 grid grid-cols-2 rounded-md bg-foreground/6 p-0.5 text-xs"
    >
      {[
        { nom: gt({ context: "sidebar view" })`Inbox`, projets: false },
        { nom: gt({ context: "sidebar view" })`Projects`, projets: true },
      ].map(({ nom, projets }) => (
        <button
          key={nom}
          type="button"
          aria-pressed={parProjet === projets}
          onClick={() => void updateClientSettings({ boringSidebarEnabled: projets })}
          className="h-6 cursor-pointer rounded-sm text-sidebar-muted-foreground outline-none transition-colors hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:bg-foreground/12 aria-pressed:font-medium aria-pressed:text-sidebar-foreground"
        >
          {nom}
        </button>
      ))}
    </div>
  );
}

/** Nom et couleur du nuage des autres machines. Absent quand il n'y en a pas. */
export function MenuMachines({
  machines,
  couleurs,
}: {
  readonly machines: ReadonlyArray<{ readonly id: string; readonly nom: string }>;
  readonly couleurs: ReadonlyMap<string, string>;
}) {
  const gt = useGT();
  const m = useMessages();
  const [noms, setNoms] = useNomsMachines();
  const [choix, setChoix] = useCouleursChoisies();
  if (machines.length === 0) return null;

  return (
    <Menu>
      <div className="shrink-0 border-t border-border/70 p-1">
        <MenuTrigger
          render={
            <button
              type="button"
              className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-left text-base outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-7 sm:text-sm"
            />
          }
        >
          <CloudIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{gt`Machine clouds`}</span>
          <ChevronRightIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        </MenuTrigger>
      </div>
      <MenuPopup side="right" align="end">
        <MenuCheckboxItem checked={noms} onCheckedChange={(coche) => setNoms(coche)}>
          {gt`Machine names`}
        </MenuCheckboxItem>
        <MenuGroup>
          <MenuGroupLabel>{gt`Cloud color`}</MenuGroupLabel>
          {machines.map(({ id, nom }) => (
            <MenuSub key={id}>
              <MenuSubTrigger>
                <Pastille couleur={couleurs.get(id)} />
                {nom}
              </MenuSubTrigger>
              <MenuSubPopup>
                <MenuRadioGroup
                  value={couleurs.get(id)}
                  onValueChange={(valeur: string) => setChoix({ ...choix, [id]: valeur })}
                >
                  {COULEURS_NUAGE.map((couleur) => (
                    <MenuRadioItem key={couleur.valeur} value={couleur.valeur}>
                      <span className="flex items-center gap-2">
                        <Pastille couleur={couleur.valeur} />
                        {m(couleur.nom)}
                      </span>
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuSubPopup>
            </MenuSub>
          ))}
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}

export function TitreSection({
  titre,
  nombre,
  id,
  replie,
  onBascule,
}: {
  readonly titre: string;
  readonly nombre: number;
  readonly id: string;
  readonly replie: boolean;
  readonly onBascule: () => void;
}) {
  return (
    <li className="mx-0.5 mt-3 mb-0.5 list-none first:mt-0">
      <CollapsibleSectionHeader
        dense
        data-sidebar-row={`shelf:${id}`}
        expanded={!replie}
        onClick={onBascule}
        accessory={<span className="font-normal tabular-nums">{nombre}</span>}
      >
        {titre}
      </CollapsibleSectionHeader>
    </li>
  );
}
