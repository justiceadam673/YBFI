import { cn } from "@/lib/utils";

const colours = ["bg-brand text-white", "bg-flame text-flame-foreground", "bg-sky text-sky-foreground"];

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase() || "?";

const colourFor = (name: string) =>
  colours[[...name].reduce((total, letter) => total + letter.charCodeAt(0), 0) % colours.length];

interface PersonPhotoProps {
  name: string;
  photo?: string | null;
  className?: string;
}

/** A person's photo, or their initials on a brand colour. The name is always written beside it, so it is decorative. */
export const PersonPhoto = ({ name, photo, className }: PersonPhotoProps) =>
  photo ? (
    <img src={photo} alt="" className={cn("h-12 w-12 shrink-0 rounded-2xl object-cover", className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-extrabold",
        colourFor(name),
        className
      )}
    >
      {initials(name)}
    </span>
  );
