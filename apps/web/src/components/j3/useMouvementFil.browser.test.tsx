import { useState } from "react";
import { expect, it, vi } from "vite-plus/test";

import { act, fakeTimers, render } from "../../../test/render";
import { useMouvementFil } from "./useMouvementFil";

interface Fil {
  readonly identite: string;
  readonly ids: ReadonlyArray<string>;
  readonly suspendu?: boolean;
}

function Conversation({ identite, ids, suspendu = false }: Fil) {
  const [defilant, setDefilant] = useState<HTMLElement | null>(null);
  useMouvementFil({
    defilant,
    identite,
    lignes: ids.map((id) => ({ id })),
    enCours: true,
    suspendu,
    synchronise: true,
    premierEnvoiLe: null,
  });
  return (
    <div data-testid="hote" style={{ position: "relative", width: 400, height: 300 }}>
      <div ref={setDefilant} style={{ position: "relative", height: 300, overflow: "auto" }}>
        {ids.map((id, index) => (
          <div
            key={id}
            style={{ position: "absolute", contain: "paint", top: index * 40, width: 300 }}
          >
            <div data-timeline-row-id={id} data-message-role="assistant" style={{ height: 40 }}>
              <div className="chat-markdown" data-streaming="">
                {`Réponse ${id}`}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

it("passe d'une conversation en cours à une autre sans rien animer", async () => {
  using _horloge = fakeTimers();
  await using screen = await render(<Conversation identite="A" ids={["a1", "a2"]} />);
  const hote = screen.getByTestId("hote").element();
  const traces = () => ({
    fantomes: hote.querySelectorAll("[data-fil-fantome]").length,
    animations: hote.getAnimations({ subtree: true }).length,
    cachees: hote.querySelectorAll("[data-revelation]").length,
  });
  const rien = { fantomes: 0, animations: 0, cachees: 0 };
  await act(() => vi.advanceTimersByTimeAsync(200));

  await screen.rerender(<Conversation identite="B" ids={["b1"]} suspendu />);
  expect(traces()).toEqual(rien);
  await screen.rerender(<Conversation identite="B" ids={["b1"]} />);
  // Le reste de la conversation arrive juste après l'ouverture : il était déjà écrit.
  await screen.rerender(<Conversation identite="B" ids={["b0", "b1", "b2"]} />);
  expect(traces()).toEqual(rien);

  await act(() => vi.advanceTimersByTimeAsync(700));
  await screen.rerender(<Conversation identite="B" ids={["b0", "b1", "b2", "b3"]} />);
  expect(traces().cachees).toBe(1);
});
