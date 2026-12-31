import { mSource } from "gt-react";
import { expect, it } from "vite-plus/test";

import { titreMiseAJour } from "./majTitre.logic";

it("nomme une ou deux mises à jour, puis reste général", () => {
  expect(titreMiseAJour(["Claude Code"], mSource)).toBe("Update Claude Code?");
  expect(titreMiseAJour(["T3 Code", "Claude Code"], mSource)).toBe(
    "Update T3 Code and Claude Code?",
  );
  expect(titreMiseAJour(["T3 Code", "Claude Code", "Codex"], mSource)).toBe("Install the updates?");
});
