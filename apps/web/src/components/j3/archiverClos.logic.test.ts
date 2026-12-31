import { mSource } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import { archiverTout, messageEchec, questionArchivage } from "./archiverClos.logic";

describe("archiverTout", () => {
  it("archive chaque fil, dans l'ordre", async () => {
    const vus: string[] = [];
    const echecs = await archiverTout(["a", "b", "c"], async (fil) => {
      vus.push(fil);
      return true;
    });
    expect(vus).toEqual(["a", "b", "c"]);
    expect(echecs).toBe(0);
  });

  it("continue après un refus ou une erreur et les compte", async () => {
    const vus: string[] = [];
    const echecs = await archiverTout(["a", "b", "c"], async (fil) => {
      vus.push(fil);
      if (fil === "a") return false;
      if (fil === "b") throw new Error("coupure");
      return true;
    });
    expect(vus).toEqual(["a", "b", "c"]);
    expect(echecs).toBe(2);
  });
});

it("accorde les messages", () => {
  expect(questionArchivage(1, mSource)).toContain("the settled thread?");
  expect(questionArchivage(4, mSource)).toContain("4 settled threads?");
  expect(messageEchec(1, mSource)).toBe("1 thread could not be archived");
  expect(messageEchec(2, mSource)).toBe("2 threads could not be archived");
});
