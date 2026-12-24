/** Links to songs that people paste in the video maker. The server fetches them, because other websites don't let a page do it. */
export const MAX_SONG_BYTES = 40 * 1024 * 1024;

/** These only play music in their own app or page, and their rules don't allow taking the file. */
const PLAYERS = ["youtube.com", "youtu.be", "spotify.com", "boomplay.com", "audiomack.com", "soundcloud.com", "music.apple.com", "deezer.com", "tiktok.com", "instagram.com", "facebook.com"];

const isOn = (host: string, site: string) => host === site || host.endsWith(`.${site}`);

/** The address of the file itself behind a pasted link, or what is wrong with the link. */
export function songFileAddress(link: string): { address: string } | { problem: string } {
  const text = link.trim();
  const full = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(full)) return { problem: "Please paste the full link to the song." };
  const url = new URL(full);
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || !url.hostname.includes(".") || url.port || url.username) return { problem: "Please paste a link that starts with https://" };
  const host = url.hostname.toLowerCase();
  const player = PLAYERS.find((site) => isOn(host, site));
  if (player) return { problem: `Songs on ${player} can't be taken from a link. Get the song file from its owner, then add it from your device.` };
  if (isOn(host, "drive.google.com") || isOn(host, "docs.google.com")) {
    if (url.pathname.includes("/folders/")) return { problem: "This is a link to a Drive folder. Open the song in Drive and copy its own link." };
    const id = url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/)?.[1] ?? url.searchParams.get("id");
    if (!id || !/^[\w-]{10,}$/.test(id)) return { problem: "Please copy the link of the song itself in Drive." };
    return { address: `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t` };
  }
  if (isOn(host, "dropbox.com")) {
    url.searchParams.delete("raw");
    url.searchParams.set("dl", "1");
  }
  return { address: url.href };
}

/** Whether a file is sound, by how it begins. What a website says about its files is often wrong. */
export function looksLikeSound(bytes: Uint8Array) {
  const text = String.fromCharCode(...bytes.subarray(0, 12));
  if (text.startsWith("ID3") || text.startsWith("OggS") || text.startsWith("fLaC")) return true;
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WAVE") return true;
  if (text.slice(4, 8) === "ftyp") return true;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  // An MP3 or AAC file without a header begins straight with a frame.
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && bytes[1] !== 0xff;
}
