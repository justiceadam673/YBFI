import { initials, TagFoot, type TagFaceProps, TagHeading, TagProgramme } from "@/components/tags/TagParts";
import { useAutoFitText } from "@/hooks/useAutoFitText";
import { FLAME_PATH, flamePath } from "@/lib/flame";
import { DEFAULT_ROLE } from "@/lib/participants";
import { FLAME, INK } from "@/lib/tagArt";
import { cn } from "@/lib/utils";

const RAYS = 28;
const PHOTO_WIDTH = 176;
const PHOTO_SCALE = PHOTO_WIDTH / 100;
const PHOTO_CLIP = `path("${flamePath(PHOTO_WIDTH / 2, 85 * PHOTO_SCALE, PHOTO_SCALE)}")`;

/** Gold rays with the ministry's flame in front. Only coordinators have it. */
export const CoordinatorArtwork = ({ className }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 330 336" preserveAspectRatio="xMidYMid slice" className={cn("absolute inset-0 h-full w-full", className)} style={{ backgroundColor: INK }}>
    {Array.from({ length: RAYS }, (_, index) => {
      const from = (index / RAYS) * Math.PI * 2;
      const to = from + Math.PI / RAYS / 1.6;
      const point = (angle: number) => `${(165 + Math.cos(angle) * 420).toFixed(1)} ${(168 + Math.sin(angle) * 420).toFixed(1)}`;
      return <path key={index} d={`M165 168L${point(from)}L${point(to)}Z`} fill={FLAME} />;
    })}
    <path d={FLAME_PATH} fill={INK} transform="translate(165 168) scale(2.16) translate(-50 -85)" />
    <path d={FLAME_PATH} fill={FLAME} transform="translate(165 168) scale(1.94) translate(-50 -85)" />
  </svg>
);

/** A black tag in a gold frame, so everyone can tell a coordinator from across the room. */
export const CoordinatorTag = (tag: TagFaceProps) => {
  const bannerRef = useAutoFitText<HTMLParagraphElement>("COORDINATOR", 48, 20, 60);
  const nameRef = useAutoFitText<HTMLHeadingElement>(tag.name, 40, 17, 82);
  const roleRef = useAutoFitText<HTMLParagraphElement>(tag.role, 17, 11, 44);

  return (
    <div className="rounded-[34px] p-[10px]" style={{ backgroundColor: FLAME }}>
      <div className="overflow-hidden rounded-[25px] text-white" style={{ backgroundColor: INK }}>
        <TagHeading />
        <div className="relative flex h-[336px] items-center justify-center overflow-hidden">
          <CoordinatorArtwork />
          <div
            className="relative flex items-center justify-center"
            style={{ width: PHOTO_WIDTH, height: 170 * PHOTO_SCALE, clipPath: PHOTO_CLIP, backgroundColor: INK, color: FLAME }}
          >
            {tag.photo ? (
              <img src={tag.photo} alt={tag.name} crossOrigin="anonymous" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="type-massive text-[60px]">
                {initials(tag.name)}
              </span>
            )}
          </div>
        </div>
        <div className="px-4 py-3" style={{ backgroundColor: FLAME, color: INK }}>
          <p ref={bannerRef} className="whitespace-nowrap text-center font-black leading-none tracking-tight [font-stretch:115%]">
            COORDINATOR
          </p>
        </div>
        <div className="px-6 pb-5 pt-5">
          <h3 ref={nameRef} className="font-black leading-none tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
            {tag.name}
          </h3>
          {tag.role !== DEFAULT_ROLE && (
            <p ref={roleRef} className="mt-2 font-bold leading-tight [overflow-wrap:anywhere]" style={{ color: FLAME }}>
              {tag.role}
            </p>
          )}
        </div>
        <div className="mx-6 border-t-2 pt-4" style={{ borderColor: FLAME }}>
          <TagProgramme title={tag.programTitle} when={tag.when} />
        </div>
        <div className="px-6 pb-6 pt-5">
          <TagFoot code={tag.participantCode} label="Coordinator ID" approved={tag.approved} />
        </div>
      </div>
    </div>
  );
};
