import { after } from "next/server";
import { checkMember, getCurrentUser } from "@/server/auth";
import { col, newId, now, toPublic } from "@/server/db";
import { alertTeam } from "@/server/alerts";
import { clientIp, HttpError, rateLimit, readBody, route } from "@/server/http";
import { requestTranscript, wakeListenerIfNeeded } from "@/server/recordings";
import { canChange, filterFrom, refusal, resources } from "@/server/resources";

type Params = { resource: string };

function find(name: string) {
  const resource = Object.hasOwn(resources, name) ? resources[name] : null;
  if (!resource) throw new HttpError(404, "Not found");
  return resource;
}

export const GET = route<Params>(async (request, { resource: name }) => {
  const resource = find(name);
  const user = await getCurrentUser();
  if (resource.read !== "anyone") checkMember(user);
  if (!canChange(resource.read, null, user)) throw new HttpError(403, refusal(resource.read));
  const docs = await (await col(name)).find(filterFrom(request, resource)).sort(resource.sort ?? { created_at: -1 }).limit(1000).toArray();
  if (name === "messages") after(() => wakeListenerIfNeeded().catch((error) => console.error("Looking for recordings to listen to failed", error)));
  return docs.map((doc) => {
    const item = toPublic(doc, resource.hidden);
    return resource.view ? resource.view(item, doc, user) : item;
  });
});

export const POST = route<Params>(async (request, { resource: name }) => {
  const resource = find(name);
  const user = await getCurrentUser();
  if (resource.create !== "anyone") checkMember(user);
  if (!canChange(resource.create, null, user)) throw new HttpError(403, refusal(resource.create));
  if (user?.role !== "admin") await rateLimit(`create:${name}`, user?.id ?? clientIp(request), 10, 600);
  const input = await readBody(request, resource.input);
  const problem = resource.check?.(input);
  if (problem) throw new HttpError(400, problem);
  if (name === "blog_comments" || name === "book_reviews") {
    const [parent, key] = name === "blog_comments" ? ["blog_posts", "post_id"] : ["books", "book_id"];
    if (!(await (await col(parent)).findOne({ _id: input[key] as string }, { projection: { _id: 1 } }))) throw new HttpError(404, "Not found");
  }
  const doc = { _id: newId(), ...input, ...resource.stamp?.(user, input), created_at: now() };
  await (await col(name)).insertOne(doc);
  if (name === "messages") after(() => requestTranscript(doc._id).catch((error) => console.error("Asking for a transcript failed", error)));
  after(() => alertTeam(name, doc).catch((error) => console.error("Telling the team by email failed", error)));
  const item = toPublic(doc, resource.hidden);
  return resource.view ? resource.view(item, doc, user) : item;
});
