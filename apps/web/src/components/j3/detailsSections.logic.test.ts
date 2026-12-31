import { describe, expect, it } from "vite-plus/test";

import { resolveThreadDetailsOrder } from "../chat/threadDetailsItems";
import { deplacerBloc, sectionsDetails } from "./detailsSections.logic";

const DEFAUT = resolveThreadDetailsOrder({ threadDetailsOrder: [] });
const ids = (order: Parameters<typeof sectionsDetails>[0]) =>
  sectionsDetails(order).map((section) => section.id);

describe("sectionsDetails", () => {
  it("réunit l'environnement et l'utilisation, même séparés dans l'ordre enregistré", () => {
    const sections = sectionsDetails(["context", "environment", "servers", "usage", "git"]);
    expect(sections.map(({ titre, blocs }) => [titre, blocs])).toEqual([
      ["Usage", ["context", "usage"]],
      ["Environment", ["environment", "git"]],
      [null, ["servers"]],
    ]);
  });
});

describe("deplacerBloc", () => {
  it("déplace une seule ligne dans sa section", () => {
    const order = deplacerBloc(DEFAUT, "machineLoad", "usage");
    expect(order.slice(-3)).toEqual(["context", "machineLoad", "usage"]);
    expect(ids(order)).toEqual(ids(DEFAUT));
  });

  it("emmène toute la section quand la ligne est lâchée dans une autre", () => {
    const order = deplacerBloc(DEFAUT, "context", "openIn");
    expect(ids(order).slice(0, 2)).toEqual(["utilisation", "environnement"]);
    expect(order.slice(0, 3)).toEqual(["context", "usage", "machineLoad"]);
  });

  it("revient à l'ordre par défaut, enregistré vide", () => {
    const order = deplacerBloc(DEFAUT, "context", "environment");
    expect(deplacerBloc(order, "context", "tasks")).toEqual([]);
  });
});
