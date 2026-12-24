import "server-only";
import { lookup as resolve } from "node:dns";
import { get } from "node:https";
import type { IncomingMessage } from "node:http";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { HttpError } from "./http";

/** Addresses inside a network or a server, which a pasted link must never reach. */
const inside = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]] as const) inside.addSubnet(net, bits, "ipv4");
/** Only this part of IPv6 is the open internet. Parts of it hold IPv4 addresses, which could lead inside. */
const open6 = new BlockList();
open6.addSubnet("2000::", 3, "ipv6");
const hidden6 = new BlockList();
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) hidden6.addSubnet(net, bits, "ipv6");

export const isPublicAddress = (address: string) => {
  const kind = isIP(address);
  if (kind === 4) return !inside.check(address, "ipv4");
  return kind === 6 && open6.check(address, "ipv6") && !hidden6.check(address, "ipv6");
};

/** Checks the address that is really connected to, so a name can't point elsewhere a moment later. */
const publicLookup: LookupFunction = (host, options, done) =>
  resolve(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "", 0);
    if (!found.length || !found.every(({ address }) => isPublicAddress(address))) return done(new Error(`${host} is not on the open internet`), "", 0);
    if (options.all) return done(null, found);
    done(null, found[0].address, found[0].family);
  });

const MAX_HOPS = 5;
const ANSWER_MS = 15_000;

/** Opens a link that someone pasted, on the open internet only, and follows it to the file. */
export async function openPublic(address: string, signal: AbortSignal): Promise<IncomingMessage> {
  let url = new URL(address);
  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    // Numbers are connected to without a lookup, so they are checked here.
    if (url.protocol !== "https:" || url.port || (isIP(host) && !isPublicAddress(host))) break;
    const response = await new Promise<IncomingMessage>((done, fail) => {
      const request = get(url, { lookup: publicLookup, signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; song fetcher)", Accept: "audio/*,*/*;q=0.5" } }, done);
      request.setTimeout(ANSWER_MS, () => request.destroy(new Error("No answer")));
      request.on("error", fail);
    }).catch((error) => {
      console.error("A pasted link could not be opened", url.hostname, error.message);
      throw new HttpError(400, "This link could not be opened. Please check it, or add the song from your device.");
    });
    const next = response.headers.location;
    if (!next || !response.statusCode || response.statusCode < 300 || response.statusCode >= 400) return response;
    response.destroy();
    if (!URL.canParse(next, url)) break;
    url = new URL(next, url);
  }
  throw new HttpError(400, "This link does not lead to a song. Please try another one, or add the song from your device.");
}
