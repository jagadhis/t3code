import { describe, expect, it } from "vite-plus/test";
import { createSwipe, flightKeyframe } from "./imageFlight";

describe("flightKeyframe", () => {
  it("superpose le centre de l'image à une vignette carrée et rogne les bords", () => {
    expect(
      flightKeyframe(
        { x: 100, y: 100, width: 800, height: 400 },
        { x: 0, y: 500, width: 40, height: 40 },
        8,
      ),
    ).toEqual({
      transform: "translate(-480px, 220px) scale(0.1)",
      clipPath: "inset(0px 200px 0px 200px round 80px)",
    });
  });

  it("garde le haut de l'image quand la vignette montre le haut", () => {
    expect(
      flightKeyframe(
        { x: 0, y: 0, width: 400, height: 800 },
        { x: 0, y: 0, width: 40, height: 40 },
        8,
        { x: 0.5, y: 0 },
      ),
    ).toEqual({
      transform: "translate(-180px, -360px) scale(0.1)",
      clipPath: "inset(0px 0px 400px 0px round 80px)",
    });
  });
});

describe("createSwipe", () => {
  const balayer = (deltas: ReadonlyArray<readonly [x: number, y: number, t: number]>) => {
    const vus: number[] = [];
    const swipe = createSwipe((direction) => vus.push(direction));
    for (const [deltaX, deltaY, timeStamp] of deltas)
      swipe({ deltaX, deltaY, timeStamp, ctrlKey: false });
    return vus;
  };

  it("ne change qu'une fois d'image par geste, élan compris", () => {
    expect(
      balayer([
        [40, 0, 1000],
        [40, 0, 1016],
        [90, 2, 1032],
        [60, 1, 1048],
      ]),
    ).toEqual([1]);
  });

  it("accepte un nouveau geste après une pause", () => {
    expect(
      balayer([
        [80, 0, 1000],
        [-80, 0, 1400],
      ]),
    ).toEqual([1, -1]);
  });

  it("ignore un défilement vertical", () => {
    expect(balayer([[70, 90, 1000]])).toEqual([]);
  });
});
