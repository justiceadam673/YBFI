import { TELEGRAM_CHANNEL } from "@/lib/telegram";

export const MINISTRY_NAME = "Young Builders Foundation International";
export const MINISTRY_LOGO = "/images/ybf-logo.jpeg";

export interface MinistryLink {
  label: string;
  handle: string;
}

/** Printed at the bottom of every programme tag. Add the ministry's other accounts here. */
export const ministryLinks: MinistryLink[] = [
  { label: "Telegram", handle: `@${TELEGRAM_CHANNEL}` },
  { label: "Website", handle: "ybfi.vercel.app" },
];
