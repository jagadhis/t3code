import type { ProjectIconColor } from "@t3tools/contracts/project";
import { projectIconColorClassName } from "../projectIconColors";
import { cn } from "~/lib/utils";

const monogramSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function ProjectMonogram({
  text,
  color,
  className,
}: {
  readonly text: string;
  readonly color: ProjectIconColor;
  readonly className?: string | undefined;
}) {
  const single = Array.from(monogramSegmenter.segment(text)).length === 1;
  // Wrap the tile to avoid menu/button SVG margin trimming.
  return (
    <span
      aria-hidden="true"
      data-slot="project-monogram"
      className={cn("inline-flex size-4 shrink-0 items-center justify-center", className)}
    >
      <svg
        viewBox="0 0 16 16"
        className={cn(
          "size-full overflow-hidden rounded-[25%] select-none",
          projectIconColorClassName(color),
        )}
        // J3: a flat tile with white letters, readable over dark glass.
        style={{ backgroundColor: "color-mix(in oklab, currentColor 58%, #24211f)" }}
      >
        <text
          x="8"
          y={single ? 11.5 : 11}
          textAnchor="middle"
          className="fill-white font-sans"
          fontSize={single ? 10 : 8.25}
          fontWeight="600"
          textLength={single ? undefined : 11.5}
          lengthAdjust="spacingAndGlyphs"
          textRendering="geometricPrecision"
        >
          {text}
        </text>
      </svg>
    </span>
  );
}
