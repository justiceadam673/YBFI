import { BadgeCheck } from "lucide-react";
import { TagQrCode } from "@/components/TagQrCode";
import { useAutoFitText } from "@/hooks/useAutoFitText";
import { MINISTRY_LOGO, MINISTRY_NAME, ministryLinks } from "@/lib/ministry";

export interface TagFaceProps {
  name: string;
  role: string;
  photo: string | null;
  programTitle: string;
  /** The dates and the place, on one line. */
  when: string;
  participantCode: string;
  approved: boolean;
}

export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
};

export const TagHeading = () => (
  <>
    {/* The slot for a lanyard */}
    <div className="mx-auto mt-4 h-3 w-16 rounded-full bg-white shadow-[inset_0_0_0_2px_rgb(10_13_36/0.15)]" />
    <div className="flex items-center gap-3 px-6 pb-4 pt-4">
      <img src={MINISTRY_LOGO} alt="" className="h-12 w-12 shrink-0 rounded-xl" />
      <p className="text-[15px] font-extrabold leading-tight [font-stretch:110%]">{MINISTRY_NAME}</p>
    </div>
  </>
);

export const TagProgramme = ({ title, when }: { title: string; when: string }) => {
  const titleRef = useAutoFitText<HTMLParagraphElement>(title, 27, 14, 66);
  return (
    <>
      <p ref={titleRef} className="font-black leading-[1.1] tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
        {title}
      </p>
      {when && <p className="mt-2 text-[13px] font-semibold leading-snug [overflow-wrap:anywhere]">{when}</p>}
    </>
  );
};

export const TagFoot = ({ code, label, approved }: { code: string; label: string; approved: boolean }) => {
  const codeRef = useAutoFitText<HTMLParagraphElement>(code, 23, 12, 36);
  return (
    <>
      <div className="flex items-center gap-4 rounded-2xl bg-white p-3 text-[#0a0d24]">
        <TagQrCode code={code} className="h-[76px] w-[76px] shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold">{label}</p>
          <p ref={codeRef} className="whitespace-nowrap font-black leading-tight tabular-nums">
            {code}
          </p>
          {approved && (
            <p className="mt-1 flex items-center gap-1 text-[11px] font-bold">
              <BadgeCheck className="h-4 w-4" /> Approved
            </p>
          )}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px] leading-snug">
        {ministryLinks.map((link) => (
          <div key={link.label} className="contents">
            <dt>{link.label}</dt>
            <dd className="font-bold [overflow-wrap:anywhere]">{link.handle}</dd>
          </div>
        ))}
      </dl>
    </>
  );
};
