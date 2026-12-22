import { useMemo } from "react";
import { TagArtwork } from "@/components/TagArtwork";
import { initials, TagFoot, type TagFaceProps, TagHeading, TagProgramme } from "@/components/tags/TagParts";
import { useAutoFitText } from "@/hooks/useAutoFitText";
import { tagArtFor } from "@/lib/tagDesigns";

/** The tag of everyone who is not a coordinator, in the design they chose. */
export const StandardTag = ({ design, ...tag }: TagFaceProps & { design: number | null }) => {
  const art = useMemo(() => tagArtFor(tag.participantCode, design), [tag.participantCode, design]);
  const { base, onBase, accent, onAccent } = art.palette;
  const nameRef = useAutoFitText<HTMLHeadingElement>(tag.name, 40, 17, 82);
  const roleRef = useAutoFitText<HTMLParagraphElement>(tag.role, 17, 11, 44);

  return (
    <div className="overflow-hidden rounded-[28px]" style={{ backgroundColor: base, color: onBase }}>
      <TagHeading />
      <div className="relative flex h-[236px] items-center justify-center overflow-hidden">
        <TagArtwork art={art} />
        <div
          className="relative flex h-[192px] w-[192px] items-center justify-center overflow-hidden"
          style={{ backgroundColor: accent, color: onAccent, border: `8px solid ${base}`, borderRadius: art.photoShape }}
        >
          {tag.photo ? (
            <img src={tag.photo} alt={tag.name} crossOrigin="anonymous" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true" className="type-massive text-[72px]">
              {initials(tag.name)}
            </span>
          )}
        </div>
      </div>
      <div className="px-6 pb-5 pt-5">
        <h3 ref={nameRef} className="font-black leading-none tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
          {tag.name}
        </h3>
        <p ref={roleRef} className="mt-2 font-bold leading-tight [overflow-wrap:anywhere]">
          {tag.role}
        </p>
      </div>
      <div className="px-6 py-4" style={{ backgroundColor: accent, color: onAccent }}>
        <TagProgramme title={tag.programTitle} when={tag.when} />
      </div>
      <div className="px-6 pb-6 pt-5">
        <TagFoot code={tag.participantCode} label="Participant ID" approved={tag.approved} />
      </div>
    </div>
  );
};
