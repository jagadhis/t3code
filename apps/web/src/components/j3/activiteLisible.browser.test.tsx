import "~/index.css";

import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../test/render";
import { ActiviteLisible } from "./ActiviteLisible";

const ligne = (cle: string) => (
  <div className="dark bg-background" style={{ width: 400 }}>
    <ActiviteLisible fil="fil" portee="groupe" cle={cle}>
      <span className="block h-6 truncate">{cle}</span>
    </ActiviteLisible>
  </div>
);
const visible = () =>
  document.querySelector(".overflow-clip > :not([aria-hidden])")?.textContent ?? "";

it("laisse chaque outil une seconde, puis le remplace en montant", async () => {
  await using screen = await render(ligne("Lecture"));
  await screen.rerender(ligne("Recherche"));
  await screen.rerender(ligne("Modification"));
  expect(visible()).toBe("Lecture");

  await vi.waitFor(() => expect(visible()).toBe("Modification"), { timeout: 3_000, interval: 10 });
  const sort = document.querySelector(".activite-sort")!;
  expect(sort.textContent).toBe("Lecture");
  expect(getComputedStyle(sort).animationName).toBe("activite-sort");
  expect(getComputedStyle(document.querySelector(".activite-entre")!).animationName).toBe(
    "activite-entre",
  );

  await vi.waitFor(() => expect(document.querySelector(".activite-sort")).toBeNull(), {
    timeout: 3_000,
  });
  expect(visible()).toBe("Modification");
});

it("garde l'outil affiché quand la ligne est recréée pour une réflexion", async () => {
  const reflexion = (
    <div className="dark bg-background" style={{ width: 400 }}>
      <section>
        <ActiviteLisible fil="autre" portee="groupe" cle="reasoning" reflexion>
          Réflexion
        </ActiviteLisible>
      </section>
    </div>
  );
  await using screen = await render(
    <ActiviteLisible fil="autre" portee="groupe" cle="Lecture">
      Lecture
    </ActiviteLisible>,
  );
  await screen.rerender(reflexion);
  expect(visible()).toBe("Lecture");
  await vi.waitFor(() => expect(visible()).toBe("Réflexion"), { timeout: 3_000, interval: 10 });
});
