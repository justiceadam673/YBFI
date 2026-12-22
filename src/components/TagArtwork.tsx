import { ART_HEIGHT, ART_WIDTH, type TagArt } from "@/lib/tagArt";
import { cn } from "@/lib/utils";

/** A generated background. It fills its parent, which needs a position and a size. */
export const TagArtwork = ({ art, className }: { art: TagArt; className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${ART_WIDTH} ${ART_HEIGHT}`}
    preserveAspectRatio="xMidYMin slice"
    className={cn("absolute inset-0 h-full w-full", className)}
    style={{ backgroundColor: art.palette.base }}
  >
    {art.shapes.map((shape, index) => (
      <path key={index} {...shape} />
    ))}
  </svg>
);
