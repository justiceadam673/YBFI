import { ministryLinks } from "@/lib/ministry";
import type { Mood } from "./colours";
import type { Words } from "./types";

export const HANDLES = ministryLinks.map((link) => link.handle).join("  ·  ");
export const NO_WORDS: Words = { kicker: "", headline: "", detail: "", when: "", where: "", name: "", footer: HANDLES };

/** Shown when the studio opens for the first time. It doesn't belong on a birthday card, so other starts leave it out. */
export const SAMPLE_PHOTO = "/images/gallery/speaker.jpg";

export interface Occasion {
  label: string;
  mood: Mood;
  /** The size it is usually made in. */
  format: string;
  words: Partial<Words>;
  /** Layouts that were drawn with this in mind come first. */
  layouts?: string[];
}

/** Words to start from. Days and places are left for people to fill in, so nobody posts an invented date. */
export const OCCASIONS: Occasion[] = [
  { label: "Sunday service", mood: "bold", format: "portrait", words: { kicker: "This Sunday", headline: "Come and build with us", detail: "Worship, the Word of Faith and a family that prays with you", when: "Sunday, add the time", where: "Add the place" } },
  { label: "Prayer night", mood: "bold", format: "portrait", words: { kicker: "Join us for", headline: "Night of Prayer", detail: "Come with your prayer points. Come expecting.", when: "Add the day and time", where: "Add the place" }, layouts: ["stage", "cover", "window", "poster", "flame", "bethlehem"] },
  { label: "Conference", mood: "modern", format: "portrait", words: { kicker: "Young Builders Foundation International", headline: "Builders Conference", detail: "Gospel, Growth, Gold and Generations", when: "Add the dates", where: "Add the place", name: "Add the speakers" }, layouts: ["speakers", "stage", "diagonal", "split", "poster", "orbit", "flame"] },
  { label: "Birthday card", mood: "playful", format: "card", words: { kicker: "With love", headline: "Happy Birthday", detail: "May this new year of your life be full of joy, growth and the goodness of God.", name: "Your YBFI family", footer: "" }, layouts: ["party", "sunburst", "card", "seal", "wreath", "bands", "snapshots", "garden", "echo"] },
  { label: "Christmas", mood: "festive", format: "card", words: { kicker: "Unto us a child is born", headline: "Merry Christmas", detail: "Peace, joy and the love of Jesus to you and your home.", name: "From all of us at YBFI" }, layouts: ["bethlehem", "wreath", "garden", "card", "window", "seal", "invitation", "bands", "deco"] },
  { label: "New year", mood: "festive", format: "square", words: { kicker: "Welcome to", headline: "A new year of building", detail: "Behold, I will do a new thing. Isaiah 43:19 (KJV)", name: "YBFI" }, layouts: ["party", "stage", "sunburst", "deco", "sunrise", "echo", "poster", "bands"] },
  { label: "Easter", mood: "festive", format: "square", words: { kicker: "Easter", headline: "He is risen", detail: "He is not here: for he is risen, as he said. Matthew 28:6 (KJV)" }, layouts: ["sunrise", "window", "garden", "sunburst", "wreath", "cover", "bands"] },
  { label: "Thank you", mood: "calm", format: "postcard", words: { headline: "Thank you", detail: "Your kindness has blessed us. May God reward your love and your giving.", name: "With gratitude, YBFI" }, layouts: ["card", "wreath", "garden", "seal", "bands", "minimal", "greetings", "invitation"] },
  { label: "Wedding", mood: "elegant", format: "card", words: { kicker: "Together with their families", headline: "Ada & Ben", detail: "invite you to celebrate their wedding", when: "Add the date and time", where: "Add the place", footer: "" }, layouts: ["invitation", "arch", "garden", "wreath", "deco", "card", "greetings", "minimal"] },
  { label: "Postcard front", mood: "calm", format: "postcard", words: { kicker: "Greetings from", headline: "Young Builders", detail: "Building believers through the Word of Faith" }, layouts: ["greetings", "cover", "sunrise", "split", "mosaic", "orbit", "snapshots", "retro"] },
  { label: "Postcard back", mood: "calm", format: "postcard", words: { headline: "Dear friend,", detail: "Write your message here.", name: "Your name", footer: "" }, layouts: ["postcard-back"] },
  { label: "Quote", mood: "modern", format: "square", words: { headline: "Add the words you want people to remember", name: "Who said it" }, layouts: ["quote", "cover", "minimal", "card", "bands", "echo", "poster", "split"] },
  { label: "Welcome", mood: "playful", format: "square", words: { kicker: "Hello", headline: "Welcome to the family", detail: "We are glad you are here.", name: "YBFI" }, layouts: ["sunburst", "party", "retro", "seal", "mosaic", "sunrise", "orbit"] },
  { label: "Save the date", mood: "elegant", format: "invite", words: { kicker: "Save the date", headline: "Add the event", when: "Add the date", where: "Add the place" }, layouts: ["invitation", "arch", "ticket", "deco", "wreath", "minimal", "orbit"] },
  { label: "Certificate", mood: "elegant", format: "a4-wide", words: { kicker: "This certificate is given to", headline: "Add the name", detail: "for faithful service and excellence", when: "Add the date", name: "Add who signs it", footer: "Young Builders Foundation International" }, layouts: ["invitation", "deco", "card", "garden", "wreath"] },
  { label: "Comfort", mood: "calm", format: "card", words: { kicker: "With our prayers", headline: "God is with you", detail: "Blessed are they that mourn: for they shall be comforted. Matthew 5:4 (KJV)", name: "Your YBFI family", footer: "" }, layouts: ["garden", "wreath", "minimal", "card", "invitation", "sunrise", "window"] },
];
