import { TagArtwork } from "@/components/TagArtwork";
import { makeTagArt } from "@/lib/tagArt";
import { cn } from "@/lib/utils";

interface ProgramCoverProps {
  program: { id: string; image_url: string | null };
  className?: string;
}

/** The programme's picture, or a design made from its id when nobody has added one. */
export const ProgramCover = ({ program, className }: ProgramCoverProps) => (
  <div className={cn("relative overflow-hidden", className)}>
    {program.image_url ? (
      <img src={program.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
    ) : (
      <TagArtwork art={makeTagArt(program.id)} />
    )}
  </div>
);
