/*
 * Checks the backend of a running copy of the site, including who may do what.
 *
 * It creates and changes data, so only run it against an empty test database:
 *   MONGODB_DB=ybfi_test ADMIN_SETUP_CODE=setup-test-code SUPER_ADMIN_EMAIL=super@example.com SITE_URL=http://localhost:3000 INSECURE_COOKIES=1 npm start
 *   npm test
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, test } from "node:test";

const BASE = process.env.TEST_URL ?? "http://localhost:3000";
const SETUP_CODE = process.env.ADMIN_SETUP_CODE ?? "setup-test-code";
const run = randomBytes(4).toString("hex");

function person() {
  let cookie = "";
  const send = async (method, path, body, headers = {}) => {
    const raw = body instanceof Uint8Array;
    const response = await fetch(`${BASE}/api/${path}`, {
      method,
      headers: { cookie, "x-forwarded-for": run, ...(body ? { "Content-Type": raw ? "application/octet-stream" : "application/json" } : {}), ...headers },
      body: body ? (raw ? body : JSON.stringify(body)) : undefined,
    });
    const set = response.headers.getSetCookie().find((c) => c.startsWith("ybfi_session="));
    if (set) cookie = set.split(";")[0];
    return response;
  };
  return {
    send,
    json: async (method, path, body, expected = 200) => {
      const response = await send(method, path, body);
      const data = await response.json();
      assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
      return data;
    },
  };
}

const visitor = person(), admin = person(), ada = person(), ben = person();
const email = (name) => `${name}-${run}@example.com`;
const PASSWORD = "correct horse";

async function upload(who, kind, type, bytes) {
  const { id, chunks } = await who.json("POST", "files", { kind, name: "My file (1).bin", type, size: bytes.length });
  const size = 2 * 1024 * 1024;
  for (let n = 0; n < chunks; n += 1) await who.json("PUT", `files/${id}/${n}`, bytes.subarray(n * size, (n + 1) * size));
  return (await who.json("POST", `files/${id}/finish`, {})).url;
}

const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const newProgram = (extra = {}) => admin.json("POST", "programs", {
  title: `Camp ${run}`, start_date: inDays(20), end_date: inDays(22), registration_deadline: inDays(0), max_participants: null, ...extra,
});
const form = (program, extra = {}) => ({ program_id: program.id, name: "Ada Obi", email: email("ada"), phone: "0800", gender: "Female", ...extra });

const DETAILS = {
  full_name: "Test Person", phone: "0803 000 0000", street: "1 Test Street", city: "Jos", state: "Plateau", country: "Nigeria",
  gender: "female", birth_day: 29, birth_month: 2, church: "", emergency_name: "", emergency_phone: "",
};
/** Makes an account and fills in the details every member must give. */
async function join(who, address, name) {
  await who.json("POST", "auth/signup", { email: address, password: PASSWORD, display_name: name });
  await who.json("PUT", "me/details", { ...DETAILS, avatar_url: await face(who) });
}
const face = (who) => upload(who, "avatar", "image/jpeg", randomBytes(50));

before(async () => {
  for (const [who, name] of [[admin, "admin"], [ada, "ada"], [ben, "ben"]]) {
    await join(who, email(name), name);
  }
  // On a database that already has an admin this would fail, which is the point of the test database.
  await admin.json("POST", "setup", { code: SETUP_CODE });
});

test("sign-up, sign-in and sign-out", async () => {
  const me = await ada.json("GET", "me");
  assert.equal(me.user.email, email("ada"));
  assert.equal(me.is_admin, false);
  assert.ok(!JSON.stringify(me).includes("password"));
  await person().json("POST", "auth/signup", { email: email("ada").toUpperCase(), password: PASSWORD, display_name: "Copy" }, 409);
  await person().json("POST", "auth/signin", { email: email("ada"), password: "wrong" }, 401);
  await person().json("POST", "auth/signin", { email: { $gt: "" }, password: "x" }, 400);
  const second = person();
  await second.json("POST", "auth/signin", { email: ` ${email("ada").toUpperCase()} `, password: PASSWORD });
  await second.json("POST", "auth/signout", {});
  assert.equal(await second.json("GET", "me"), null);
});

test("nothing for members opens before someone gives their details", async () => {
  const eve = person();
  await eve.json("POST", "auth/signup", { email: email("eve"), password: PASSWORD, display_name: "Eve" });
  for (const path of ["prayer_requests", "programs", "registrations?mine=1", "visions_dreams", "users"]) await eve.json("GET", path, undefined, 403);
  await eve.json("POST", "testimonies", { testimony: "T" }, 403);
  await eve.json("PATCH", "me", { phone: "1" }, 403);
  assert.equal((await eve.json("GET", "me")).profile.phone, null);
  // What anyone may read stays open.
  await eve.json("GET", "announcements");

  await visitor.json("PUT", "me/details", DETAILS, 401);
  for (const wrong of [
    { full_name: " " }, { phone: "12" }, { street: "" }, { city: undefined }, { state: "" }, { country: "" }, { gender: "" },
    { birth_day: 31, birth_month: 4 }, { birth_month: 13 }, { birth_day: undefined }, { emergency_name: "Ma" }, { emergency_name: "Ma", emergency_phone: "x" },
  ]) await eve.json("PUT", "me/details", { ...DETAILS, ...wrong }, 400);
  await eve.json("GET", "prayer_requests", undefined, 403);

  // A picture is needed too, and only their own upload will do.
  await eve.json("PUT", "me/details", DETAILS, 400);
  const adas = (await ada.json("GET", "me")).profile.avatar_url;
  for (const avatar_url of ["/images/ybf-logo.jpeg", adas, "https://elsewhere.example/x.png"]) await eve.json("PUT", "me/details", { ...DETAILS, avatar_url }, 400);
  await eve.json("POST", "files", { kind: "vision-image", name: "a", type: "image/png", size: 5 }, 403);
  const avatar_url = await face(eve);
  await eve.json("PUT", "me/details", { ...DETAILS, avatar_url, church: " Grace ", role: "admin", details_at: "x" });
  await eve.json("PATCH", "me", { avatar_url: null }, 400);
  await eve.json("PATCH", "me", { avatar_url: adas }, 400);
  // Changing the details keeps the picture; a new picture takes the old one's place.
  await eve.json("PUT", "me/details", DETAILS);
  assert.equal((await eve.json("GET", "me")).profile.avatar_url, avatar_url);
  await eve.json("PUT", "me/details", { ...DETAILS, church: "Grace", avatar_url: await face(eve) });
  assert.equal((await fetch(BASE + avatar_url)).status, 404);
  await eve.json("GET", "prayer_requests");
  const me = await eve.json("GET", "me");
  assert.deepEqual([me.profile.church, me.profile.birth_day, me.profile.emergency_name, me.is_admin], ["Grace", 29, null, false]);
  const seen = (await admin.json("GET", "users")).find((user) => user.email === email("eve"));
  assert.equal(seen.street, DETAILS.street);
  assert.ok(seen.details_at > "2026");
  // Members never see each other's details.
  await eve.json("POST", "prayer_requests", { prayer: "P", is_anonymous: false });
  assert.ok(!JSON.stringify(await ada.json("GET", "prayer_requests")).includes(DETAILS.street));
});

test("someone can delete their account without giving their details", async () => {
  const kemi = person();
  await kemi.json("POST", "auth/signup", { email: email("kemi"), password: PASSWORD, display_name: "Kemi" });
  await kemi.json("DELETE", "me", { password: PASSWORD });
  assert.equal(await kemi.json("GET", "me"), null);
});

test("the setup code works once", async () => {
  await ada.json("POST", "setup", { code: SETUP_CODE }, 403);
  assert.equal((await ada.json("GET", "setup")).needs_admin, false);
});

test("private records are not readable by visitors or members", async () => {
  for (const path of ["donations", "questions", "contact_submissions", "users", "registrations", "programs?all=1"]) {
    await visitor.json("GET", path, undefined, 401);
    await ada.json("GET", path, undefined, 403);
    await admin.json("GET", path);
  }
  for (const path of ["sessions", "constructor", "file_chunks", "admin_passwords"]) await admin.json("GET", path, undefined, 404);
});

test("only admins publish", async () => {
  const items = {
    announcements: { title: "T", content: "C" },
    messages: { title: "T", date: "2026-01-01", audio_url: "/audio/day-1-takeover.mp3" },
    blog_posts: { title: "T", content: "C", author_name: "A" },
    books: { title: "T", author: "A", cover_image_url: "/images/ybf-logo.jpeg", file_url: "/audio/x.pdf" },
    gallery_images: { image_url: "/images/ybf-logo.jpeg" },
  };
  for (const [path, body] of Object.entries(items)) {
    await visitor.json("POST", path, body, 401);
    await ada.json("POST", path, body, 403);
    const { id } = await admin.json("POST", path, body);
    // The library is part of Billionaire's Corner, so visitors can't list the books.
    assert.ok((await (path === "books" ? admin : visitor).json("GET", path)).some((item) => item.id === id));
    await ada.json("DELETE", `${path}/${id}`, undefined, 403);
    await admin.json("DELETE", `${path}/${id}`);
  }
  await admin.json("POST", "gallery_images", { image_url: "https://elsewhere.example/x.png" }, 400);
});

test("a partial change leaves the other fields alone", async () => {
  const post = await admin.json("POST", "messages", { title: "T", date: "2026-01-01", speaker: "S", audio_url: "/audio/a.mp3", is_voice_note: true });
  const changed = await admin.json("PATCH", `messages/${post.id}`, { title: "New" });
  assert.deepEqual([changed.title, changed.speaker, changed.is_voice_note, changed.audio_url], ["New", "S", true, "/audio/a.mp3"]);
});

test("comments carry the member's own name", async () => {
  const post = await admin.json("POST", "blog_posts", { title: "T", content: "C", author_name: "A" });
  await visitor.json("POST", "blog_comments", { post_id: post.id, comment: "Hi" }, 401);
  const comment = await ada.json("POST", "blog_comments", { post_id: post.id, comment: "Hi", name: "Pastor", user_id: "x" });
  assert.equal(comment.name, "ada");
  assert.ok(!("user_id" in comment));
  await ben.json("DELETE", `blog_comments/${comment.id}`, undefined, 403);
  await ada.json("POST", "blog_comments", { post_id: "missing", comment: "Hi" }, 404);
  await admin.json("DELETE", `blog_posts/${post.id}`);
  assert.equal((await visitor.json("GET", `blog_comments?post_id=${post.id}`)).length, 0);
});

test("admins read contact messages and mark them as done", async () => {
  const message = await visitor.json("POST", "contact_submissions", { name: "V", email: "v@example.com", message: `Hello ${run}`, handled: true });
  assert.equal(message.handled, false);
  await ada.json("PATCH", `contact_submissions/${message.id}`, { handled: true }, 403);
  const done = await admin.json("PATCH", `contact_submissions/${message.id}`, { handled: true, message: "changed" });
  assert.deepEqual([done.handled, done.message], [true, `Hello ${run}`]);
  await admin.json("DELETE", `contact_submissions/${message.id}`);
});

test("admins remove what anyone wrote, members only their own", async () => {
  await ada.json("POST", "testimonies", { testimony: `Remove me ${run}` });
  const find = async (who) => (await who.json("GET", "testimonies")).find((item) => item.testimony === `Remove me ${run}`);
  assert.deepEqual([(await find(ada)).can_remove, (await find(ben)).can_remove, (await find(visitor)).can_remove, (await find(admin)).can_remove], [true, false, false, true]);
  const { id } = await find(ada);
  await visitor.json("DELETE", `testimonies/${id}`, undefined, 401);
  await ben.json("DELETE", `testimonies/${id}`, undefined, 403);
  await admin.json("DELETE", `testimonies/${id}`);
  await admin.json("DELETE", `testimonies/${id}`, undefined, 404);

  const prayer = await ada.json("POST", "prayer_requests", { prayer: `Pray ${run}`, is_anonymous: true });
  await ben.json("POST", `prayer_requests/${prayer.id}/encouragements`, { text: "One" });
  await ben.json("POST", `prayer_requests/${prayer.id}/encouragements`, { text: "Two" });
  const notes = async (who) => (await who.json("GET", "prayer_requests")).find((item) => item.id === prayer.id).encouragements;
  assert.deepEqual((await notes(ada)).map((note) => note.can_remove), [false, false]);
  const [one] = await notes(ben);
  await ada.json("DELETE", `prayer_requests/${prayer.id}/encouragements/${one.id}`, undefined, 403);
  await ben.json("DELETE", `prayer_requests/${prayer.id}/encouragements/${one.id}`);
  assert.equal((await notes(ada)).length, 1);
  await ben.json("DELETE", `prayer_requests/${prayer.id}`, undefined, 403);
  await ada.json("DELETE", `prayer_requests/${prayer.id}`);
  assert.ok(!(await ben.json("GET", "prayer_requests")).some((item) => item.id === prayer.id));
});

test("changing a password needs the old one and signs out other devices", async () => {
  const dele = person(), phone = person();
  await dele.json("POST", "auth/signup", { email: email("dele"), password: PASSWORD, display_name: "Dele" });
  await phone.json("POST", "auth/signin", { email: email("dele"), password: PASSWORD });
  await visitor.json("POST", "auth/password", { current: PASSWORD, password: "new password" }, 401);
  await dele.json("POST", "auth/password", { current: "wrong", password: "new password" }, 400);
  await dele.json("POST", "auth/password", { current: PASSWORD, password: "short" }, 400);
  await dele.json("POST", "auth/password", { current: PASSWORD, password: "new password" });
  assert.equal((await dele.json("GET", "me")).user.email, email("dele"));
  assert.equal(await phone.json("GET", "me"), null);
  await phone.json("POST", "auth/signin", { email: email("dele"), password: PASSWORD }, 401);
  await phone.json("POST", "auth/signin", { email: email("dele"), password: "new password" });
});

test("donations and questions", async () => {
  const gift = await visitor.json("POST", "donations", { donor_name: "D", donor_email: "d@example.com", donor_phone: "1", amount: 500, payment_method: "opay", status: "confirmed" });
  assert.equal(gift.status, "pending");
  await visitor.json("POST", "donations", { donor_name: "D", donor_email: "d@example.com", donor_phone: "1", amount: -5, payment_method: "opay" }, 400);
  const question = await visitor.json("POST", "questions", { name: "Q", email: "q@example.com", question: "Why?", answer: "fake" });
  assert.equal(question.answer, null);
  await ada.json("PATCH", `questions/${question.id}`, { answer: "x" }, 403);
  assert.ok((await admin.json("PATCH", `questions/${question.id}`, { answer: "Because" })).answered_at);

  const mine = await ada.json("POST", "questions", { name: "Ada", email: "ada@example.com", question: `Mine ${run}?` });
  await admin.json("PATCH", `questions/${mine.id}`, { answer: "Yes" });
  const listed = await ada.json("GET", "questions/mine");
  assert.equal(listed.find((item) => item.id === mine.id).answer, "Yes");
  assert.ok(!listed.some((item) => item.id === question.id));
  await visitor.json("GET", "questions/mine", undefined, 401);
});

test("visions can only be changed by their author or an admin", async () => {
  const vision = await ada.json("POST", "visions_dreams", { title: "T", description: "D", category: "dream", status: "waiting", date_received: "2026-01-01" });
  await visitor.json("GET", "visions_dreams", undefined, 401);
  const seen = (who) => who.json("GET", "visions_dreams").then((all) => all.find((v) => v.id === vision.id).can_edit);
  assert.deepEqual([await seen(ada), await seen(ben), await seen(admin)], [true, false, true]);
  await ben.json("PATCH", `visions_dreams/${vision.id}`, { status: "fulfilled" }, 403);
  assert.equal((await ada.json("PATCH", `visions_dreams/${vision.id}`, { status: "fulfilled" })).description, "D");
});

test("anonymous prayers never show who asked, and count each member once", async () => {
  const prayer = await ada.json("POST", "prayer_requests", { prayer: "Please pray", is_anonymous: true });
  await ben.json("POST", `prayer_requests/${prayer.id}/pray`, {});
  await ben.json("POST", `prayer_requests/${prayer.id}/pray`, {});
  const seen = (await admin.json("GET", "prayer_requests")).find((p) => p.id === prayer.id);
  assert.equal(seen.prayer_count, 1);
  assert.equal(seen.name, null);
  assert.ok(!("user_id" in seen) && !("prayed_by" in seen));
});

test("registration: tag, one per person, limit and deadline", async () => {
  const program = await newProgram({ max_participants: 2 });
  const mine = await ada.json("POST", "registrations", form(program, { tag_status: "approved", photo_url: "/images/x.png" }));
  assert.match(mine.participant_code, /^YBFI-[A-Z]{1,4}\d\d-\d{3,}$/);
  assert.equal(mine.tag_status, "pending");
  assert.equal(mine.photo_url, null);
  assert.equal(mine.programs.title, program.title);
  await ada.json("POST", "registrations", form(program), 409);

  // Two people go for the last place at the same moment.
  const cara = person();
  await join(cara, email("cara"), "cara");
  const race = await Promise.all([ben, cara].map((who) => who.send("POST", "registrations", form(program))));
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);

  // Many people at once, in two programmes with the same name: every ID is different.
  const twins = [await newProgram(), await newProgram()];
  const walkIn = (n) => ({ walk_in: true, program_id: twins[n % 2].id, name: `W ${n}`, phone: "1", gender: "Male", email: "" });
  const codes = (await Promise.all(Array.from({ length: 12 }, (_, n) => admin.json("POST", "registrations", walkIn(n))))).map((r) => r.participant_code);
  assert.equal(new Set(codes).size, 12);
  assert.equal((await ada.json("GET", "programs")).find((p) => p.id === program.id).registration_count, 2);

  const closed = await newProgram({ registration_deadline: inDays(-3) });
  await ada.json("POST", "registrations", form(closed), 409);

  // A programme on the schedule can be seen, but nobody can register until it opens. Admins can still add walk-ins.
  const at = (ms) => new Date(Date.now() + ms).toISOString();
  const later = await newProgram({ registration_deadline: inDays(5), registration_opens_at: at(86_400_000) });
  assert.equal((await ada.json("GET", "programs")).find((p) => p.id === later.id).registration_opens_at, later.registration_opens_at);
  assert.match((await ada.json("POST", "registrations", form(later), 409)).error, /^Registration opens on .+ (am|pm), Nigerian time\.$/);
  await admin.json("POST", "registrations", { walk_in: true, program_id: later.id, name: "Early", phone: "1", gender: "Male", email: "" });
  await admin.json("PATCH", `programs/${later.id}`, { registration_deadline: inDays(-1) }, 400);
  await admin.json("PATCH", `programs/${later.id}`, { registration_opens_at: at(9 * 86_400_000) }, 400);
  await admin.json("PATCH", `programs/${later.id}`, { registration_opens_at: "tomorrow" }, 400);
  await ada.json("PATCH", `programs/${later.id}`, { registration_opens_at: null }, 403);
  await assert.rejects(newProgram({ registration_opens_at: at(5 * 86_400_000) }), /Registration must open before/);
  // It opens by itself when the time comes.
  await admin.json("PATCH", `programs/${later.id}`, { registration_opens_at: at(1200) });
  await ada.json("POST", "registrations", form(later), 409);
  await new Promise((done) => setTimeout(done, 1300));
  await ada.json("POST", "registrations", form(later));

  const custom = await newProgram({ custom_fields: [{ id: "size", label: "Shirt size", required: true }] });
  await ada.json("POST", "registrations", form(custom), 400);
  assert.deepEqual((await ada.json("POST", "registrations", form(custom, { custom_field_values: { size: "M", extra: "x" } }))).custom_field_values, { size: "M" });
});

test("members can't approve themselves; admins can approve, notify and remove", async () => {
  const program = await newProgram();
  const mine = await ada.json("POST", "registrations", form(program));
  await ada.json("PATCH", `registrations/${mine.id}`, { tag_status: "approved" }, 403);
  await ada.json("PATCH", `registrations/${mine.id}`, { role: "Pastor" }, 403);
  await ben.json("PATCH", `registrations/${mine.id}`, { notice_seen: true }, 403);
  await ben.json("PATCH", `registrations/${mine.id}`, { tag_design: 5 }, 403);
  await ada.json("PATCH", `registrations/${mine.id}`, { is_coordinator: true }, 403);
  await ada.json("PATCH", `registrations/${mine.id}`, { tag_design: 5, is_coordinator: true });
  assert.ok(!(await ada.json("GET", "registrations?mine=1")).find((r) => r.id === mine.id).is_coordinator);
  const eager = await ben.json("POST", "registrations", { ...form(program), role: "Coordinator", is_coordinator: true });
  assert.ok(!eager.is_coordinator);
  assert.equal((await admin.json("PATCH", `registrations/${mine.id}`, { is_coordinator: true })).is_coordinator, true);
  for (const wrong of [0, 1001, 2.5, "7"]) await ada.json("PATCH", `registrations/${mine.id}`, { tag_design: wrong }, 400);
  assert.equal((await ada.json("PATCH", `registrations/${mine.id}`, { tag_design: 1000 })).tag_design, 1000);
  assert.equal((await ada.json("PATCH", `registrations/${mine.id}`, { tag_design: null })).tag_design, null);
  await admin.json("PATCH", `registrations/${mine.id}`, { notify: true }, 400);
  await admin.json("PATCH", `registrations/${mine.id}`, { tag_status: "approved" });
  assert.ok((await admin.json("PATCH", `registrations/${mine.id}`, { notify: true })).tag_notified_at);
  assert.ok((await ada.json("PATCH", `registrations/${mine.id}`, { notice_seen: true })).tag_notice_seen_at);
  assert.equal((await admin.json("GET", `registrations?q=${mine.participant_code}`)).length, 1);
  assert.equal((await admin.json("GET", "registrations?q=.*")).length, 0);

  const walkIn = await admin.json("POST", "registrations", { walk_in: true, program_id: program.id, name: "Walk In", phone: "1", gender: "Male", email: "" });
  assert.equal(walkIn.tag_status, "approved");
  assert.ok(!(await admin.json("GET", "registrations?mine=1")).some((r) => r.id === walkIn.id));
  await ada.json("POST", "registrations", { walk_in: true, program_id: program.id, name: "X", phone: "1", gender: "Male" }, 403);

  await ada.json("DELETE", `registrations/${mine.id}`, undefined, 403);
  await admin.json("DELETE", `registrations/${mine.id}`);
  await ada.json("POST", "registrations", form(program));
  await admin.json("DELETE", `programs/${program.id}`);
  assert.equal((await admin.json("GET", `registrations?program_id=${program.id}`)).length, 0);
});

test("files: rules, pieces, ranges and clean-up", async () => {
  const bytes = new Uint8Array(randomBytes(5 * 1024 * 1024 + 123));
  await visitor.json("POST", "files", { kind: "avatar", name: "a", type: "image/png", size: 5 }, 401);
  await ada.json("POST", "files", { kind: "gallery", name: "a", type: "image/png", size: 5 }, 403);
  await ada.json("POST", "files", { kind: "avatar", name: "a.svg", type: "image/svg+xml", size: 5 }, 400);
  await ada.json("POST", "files", { kind: "avatar", name: "a.png", type: "image/png", size: 2 * 1024 * 1024 }, 400);
  const started = await ada.json("POST", "files", { kind: "avatar", name: "a.png", type: "image/png", size: 10 });
  await ben.json("PUT", `files/${started.id}/0`, new Uint8Array(10), 404);
  await ada.json("PUT", `files/${started.id}/0`, new Uint8Array(9), 400);
  await ada.json("POST", `files/${started.id}/finish`, {}, 400);

  const url = await upload(admin, "message", "audio/mpeg", bytes);
  const full = await fetch(BASE + url);
  assert.equal(full.headers.get("content-type"), "audio/mpeg");
  assert.deepEqual(new Uint8Array(await full.arrayBuffer()), bytes);
  for (const [range, from, to] of [["0-99", 0, 99], ["2097100-2097200", 2097100, 2097200], ["5000000-", 5000000, bytes.length - 1], ["-50", bytes.length - 50, bytes.length - 1]]) {
    const part = await fetch(BASE + url, { headers: { Range: `bytes=${range}` } });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get("content-range"), `bytes ${from}-${to}/${bytes.length}`);
    assert.deepEqual(new Uint8Array(await part.arrayBuffer()), bytes.subarray(from, to + 1));
  }
  assert.equal((await fetch(BASE + url, { headers: { Range: `bytes=${bytes.length}-` } })).status, 416);

  const message = await admin.json("POST", "messages", { title: "T", date: "2026-01-01", audio_url: url });
  await admin.json("DELETE", `messages/${message.id}`);
  assert.equal((await fetch(BASE + url)).status, 404);
});

test("profiles: members change only allowed fields", async () => {
  const me = await ben.json("PATCH", "me", { bio: "Hello", role: "admin", email: "x@example.com" });
  assert.equal(me.profile.bio, "Hello");
  assert.equal(me.is_admin, false);
  assert.equal(me.user.email, email("ben"));
  const photo = await upload(ben, "avatar", "image/png", new Uint8Array(randomBytes(500)));
  await ben.json("PATCH", "me", { avatar_url: photo });
  assert.equal((await ben.json("GET", "me")).profile.avatar_url, photo);
});

test("admins manage roles and password links", async () => {
  const members = await admin.json("GET", "users");
  assert.ok(!JSON.stringify(members).includes("password_hash"));
  const id = members.find((m) => m.email === email("ben")).id;
  const adminId = members.find((m) => m.email === email("admin")).id;
  await ada.json("PUT", `users/${id}/role`, { role: "admin" }, 403);
  await admin.json("PUT", `users/${adminId}/role`, { role: "user" }, 400);
  await admin.json("PUT", `users/${id}/role`, { role: "admin" });
  await ben.json("GET", "donations");
  await admin.json("PUT", `users/${id}/role`, { role: "user" });
  await ben.json("GET", "donations", undefined, 403);

  await ada.json("POST", `users/${id}/password-link`, {}, 403);
  const { url } = await admin.json("POST", `users/${id}/password-link`, {});
  const token = new URL(url).searchParams.get("token");
  await visitor.json("POST", "auth/reset", { token, password: "short" }, 400);
  await person().json("POST", "auth/reset", { token, password: "a brand new one" });
  await person().json("POST", "auth/reset", { token, password: "a brand new one" }, 400);
  assert.equal(await ben.json("GET", "me"), null, "old sign-ins end when the password changes");
  await ben.json("POST", "auth/signin", { email: email("ben"), password: PASSWORD }, 401);
  await ben.json("POST", "auth/signin", { email: email("ben"), password: "a brand new one" });
});

test("requests from other websites, bad input and repeated guesses are refused", async () => {
  assert.equal((await ada.send("POST", "testimonies", { testimony: "x" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await ada.send("POST", "auth/signout", {}, { origin: "null" })).status, 403);
  assert.ok(await ada.json("GET", "me"));
  await ada.json("POST", "testimonies", {}, 400);
  await visitor.json("GET", "cron/reminders", undefined, 401);
  await visitor.json("POST", "gospel-buddy", { message: "Hi", mode: "questions" }, 401);
  let last;
  for (let i = 0; i < 11; i += 1) last = await person().send("POST", "auth/signin", { email: email("nobody"), password: "guess" });
  assert.equal(last.status, 429);
});

test("members encourage each other, and only the person who asked marks a prayer as answered", async () => {
  await visitor.json("GET", "prayer_requests", undefined, 401);
  const prayer = await ada.json("POST", "prayer_requests", { prayer: "Please pray for my exams" });
  await ben.json("POST", `prayer_requests/${prayer.id}/encouragements`, { text: "Praying with you" });
  await ben.json("POST", `prayer_requests/${prayer.id}/encouragements`, { text: " " }, 400);
  await ben.json("POST", `prayer_requests/${prayer.id}/answered`, { note: "Not mine" }, 403);
  await ada.json("POST", `prayer_requests/${prayer.id}/answered`, { note: "I passed" });
  const list = await ben.json("GET", "prayer_requests");
  const seen = list.find((p) => p.id === prayer.id);
  assert.equal(seen.status, "answered");
  assert.equal(seen.answer_note, "I passed");
  assert.equal(seen.encouragements[0].text, "Praying with you");
  assert.equal(seen.is_mine, false);
  assert.ok(!JSON.stringify(list).includes("user_id"));
});

test("each member's Amen counts once and can be taken back", async () => {
  await ada.json("POST", "testimonies", { testimony: `God is faithful ${run}` });
  const find = async (who) => (await who.json("GET", "testimonies")).find((t) => t.testimony.endsWith(run));
  const { id } = await find(ben);
  await ben.json("POST", `testimonies/${id}/amen`, { amen: true });
  await ben.json("POST", `testimonies/${id}/amen`, { amen: true });
  assert.equal((await find(ben)).amen_count, 1);
  assert.equal((await find(ada)).amen_by_me, false);
  await ben.json("POST", `testimonies/${id}/amen`, { amen: false });
  assert.equal((await find(visitor)).amen_count, 0);
});

test("Daily Walk accepts only known steps on the current day", async () => {
  const day = new Date().toISOString().slice(0, 10);
  await visitor.json("POST", "daily_walk", { day, step: "read" }, 401);
  await ada.json("POST", "daily_walk", { day: "2020-01-01", step: "read" }, 400);
  await ada.json("POST", "daily_walk", { day, step: "sleep" }, 400);
  // Several taps at once must not fail or create a second record.
  await Promise.all(["read", "read", "confess", "pray"].map((step) => ada.json("POST", "daily_walk", { day, step })));
});

const NOTE = "I learned to be faithful in small things.";
const SUPER = process.env.SUPER_ADMIN_EMAIL ?? "super@example.com";
const boss = person();

test("Billionaire's Corner opens only to people its leaders approve", async () => {
  const day = new Date().toISOString().slice(0, 10);
  await join(boss, SUPER, "Super");
  const users = await boss.json("GET", "users");
  const idOf = (name) => users.find((user) => user.email === email(name)).id;
  const list = () => boss.json("GET", `corner/members?day=${day}`);
  const closed = [
    ["GET", "tracker"], ["POST", "tracker", { day, key: "prayer", count: 1 }], ["PUT", "tracker", {}], ["POST", "tracker/commitment", {}], ["POST", "tracker/review", {}],
    ["GET", "reading_plans"], ["POST", "reading_plans", {}], ["PATCH", "reading_plans/x", {}], ["DELETE", "reading_plans/x"], ["GET", "reading_plans/x/notes"], ["POST", "reading_plans/x/progress", {}],
    ["GET", "wealth"], ["POST", "wealth", {}], ["DELETE", "wealth/x"], ["GET", "manual"], ["GET", "manual/x"], ["PUT", "manual/x/report", {}], ["GET", "book_reviews"], ["POST", "book_reviews", {}],
  ];
  // Site admins need approval too. They only reach the library, where they add the books.
  for (const [method, path, body] of closed) {
    await visitor.json(method, path, body, 401);
    await ben.json(method, path, body, 403);
    if (!path.startsWith("book")) await admin.json(method, path, body, 403);
  }
  await ben.json("GET", "books", undefined, 403);
  await admin.json("GET", "books");

  await visitor.json("POST", "corner/access", { note: "" }, 401);
  await ben.json("POST", "corner/access", { note: `Let me in ${run}` });
  await ben.json("POST", "corner/access", { note: "Again" });
  assert.deepEqual((await list()).requests.map(({ id, note }) => [id, note]), [[idOf("ben"), `Let me in ${run}`]]);
  assert.ok(!JSON.stringify(await admin.json("GET", "users")).includes("Let me in"));
  await ben.json("GET", "tracker", undefined, 403);
  for (const who of [ben, admin]) await who.json("PUT", `corner/access/${idOf("ben")}`, { approved: true }, 403);

  await boss.json("PUT", `corner/access/${idOf("ben")}`, { approved: false });
  assert.deepEqual((await list()).requests, []);
  await ben.json("GET", "tracker", undefined, 403);
  await ben.json("POST", "corner/access", { note: "" });
  for (const name of ["ada", "ben"]) await boss.json("PUT", `corner/access/${idOf(name)}`, { approved: true });
  await ben.json("GET", "tracker");
  await ben.json("GET", "books");
  await ben.json("POST", "corner/access", { note: "" }, 409);
  assert.deepEqual((await list()).members.filter((member) => !member.signed).map((member) => member.id).filter((id) => id === idOf("ben")), [idOf("ben")]);

  await boss.json("PUT", `corner/access/${idOf("ben")}`, { approved: false });
  await ben.json("GET", "tracker", undefined, 403);
  await boss.json("GET", `corner/members/${idOf("ben")}`, undefined, 404);
  await boss.json("PUT", `corner/access/${idOf("ben")}`, { approved: true });
});

test("reading plans are strict, belong to one member and count in the tracker", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const later = inDays(364);
  const bible = { kind: "bible", scope: "whole", read_at: "05:00", start_day: day, end_day: later };
  const book = { kind: "book", title: "Book", author: "", total: 90, read_at: "21:00", start_day: day, end_day: inDays(8) };
  await visitor.json("GET", "reading_plans", undefined, 401);
  await visitor.json("GET", "tracker", undefined, 401);
  await ada.json("POST", "reading_plans", { ...bible, scope: "custom" }, 400);
  await ada.json("POST", "reading_plans", { ...bible, start_day: later, end_day: day }, 400);
  await ada.json("POST", "reading_plans", { ...bible, read_at: "25:00" }, 400);
  // Slower than three chapters or ten pages a day.
  await ada.json("POST", "reading_plans", { ...bible, scope: "new" }, 400);
  await ada.json("POST", "reading_plans", { ...book, end_day: inDays(9) }, 400);

  const plan = await ada.json("POST", "reading_plans", bible);
  assert.deepEqual([plan.total, plan.position, plan.read_at, "user_id" in plan], [1189, 0, "05:00", false]);
  await ada.json("POST", "reading_plans", { ...bible, scope: "gospels", end_day: inDays(20) }, 400);
  const second = await ada.json("POST", "reading_plans", book);
  assert.equal((await ben.json("GET", "reading_plans")).length, 0);
  await ben.json("POST", `reading_plans/${plan.id}/progress`, { day, position: 1 }, 404);
  await ben.json("PATCH", `reading_plans/${plan.id}`, { action: "stop", reason: NOTE }, 404);
  await ben.json("DELETE", `reading_plans/${plan.id}`, undefined, 404);

  const counted = async () => (await ada.json("GET", "tracker")).days[day].plans[plan.id];
  const read = (position, note, expected) => ada.json("POST", `reading_plans/${plan.id}/progress`, { day, position, note }, expected);
  await read(1);
  assert.deepEqual(await counted(), { habit: "bible", count: 1, done: false });
  await read(10, "ok", 400);
  await read(10, NOTE);
  await read(10, NOTE);
  assert.deepEqual(await counted(), { habit: "bible", count: 10, done: true });
  await read(1190, NOTE, 400);
  await ada.json("POST", `reading_plans/${plan.id}/progress`, { day: "2020-01-01", position: 11 }, 400);
  assert.deepEqual((await ada.json("GET", `reading_plans/${plan.id}/notes`)).map((note) => note.text), [NOTE]);
  assert.equal((await ben.json("GET", `reading_plans/${plan.id}/notes`)).length, 0);

  // Sooner at any time, later once and with a reason.
  const length = (end_day, reason, expected) => ada.json("PATCH", `reading_plans/${plan.id}`, { action: "length", today: day, end_day, reason }, expected);
  assert.equal((await length(inDays(100))).extended, false);
  await length(inDays(200), "", 400);
  assert.equal((await length(inDays(200), NOTE)).extended, true);
  await length(inDays(201), NOTE, 400);
  assert.equal((await length(inDays(50))).end_day, inDays(50));

  await ada.json("PATCH", `reading_plans/${plan.id}`, { action: "stop", reason: "no" }, 400);
  assert.ok((await ada.json("PATCH", `reading_plans/${plan.id}`, { action: "stop", reason: NOTE })).stopped_at);
  await read(12, NOTE, 400);
  await ada.json("DELETE", `reading_plans/${second.id}`);
  assert.equal((await counted()).count, 10);
});

test("the habit tracker keeps to its rules", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const sign = (extra, expected) => ben.json("POST", "tracker/commitment", { name: "Ben", why: NOTE, goal_usd: 10000, signed_day: day, ...extra }, expected);
  await visitor.json("POST", "tracker/commitment", {}, 401);
  await sign({ why: "money" }, 400);
  await sign({ goal_usd: 1 }, 400);
  await sign();
  const { habits, commitment } = await ben.json("GET", "tracker");
  assert.equal(commitment.goal_usd, 10000);
  await ben.json("POST", "tracker", { day, key: "prayer", count: 30 });
  await ben.json("POST", "tracker", { day: inDays(-5), key: "prayer", count: 1 }, 400);
  await ben.json("POST", "tracker", { day, key: "prayer.x", count: 1 }, 400);
  await ben.json("POST", "tracker", { day, key: "unknown", count: 1 }, 404);
  await ben.json("PUT", "tracker", { day, habits: [habits[0], habits[0]] }, 400);

  // Core habits come back, and a raised goal stays raised for 30 days.
  await ben.json("PUT", "tracker", { day, habits: habits.map((habit) => ({ ...habit, goal: habit.goal + 5 })) });
  await ben.json("PUT", "tracker", { day, habits: [habits[0]] }, 400);
  const saved = await ben.json("GET", "tracker");
  assert.deepEqual([saved.habits.length, saved.habits[1].goal, saved.days[day].goals.prayer.goal], [habits.length, 35, 35]);

  await ben.json("POST", "tracker/review", { day: inDays(-1), review: NOTE });
  await ben.json("POST", "tracker/review", { day: inDays(-4), review: NOTE }, 400);
  // A reason that was sent stays, the streak is back to zero and the day opens at once.
  await ben.json("POST", "tracker/review", { day: inDays(-1), review: `${NOTE} And more.` }, 409);
  const { review, verdict } = (await ben.json("GET", "tracker")).days[inDays(-1)];
  assert.deepEqual([review, verdict], [NOTE, "reset"]);
  await ben.json("POST", "tracker", { day, key: "prayer", count: 30 });
});

test("the money record is private, in dollars, and counts giving and saving", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const entry = { kind: "income", day, amount: 1000, currency: "USD" };
  await visitor.json("GET", "wealth", undefined, 401);
  await ben.json("POST", "wealth", { ...entry, amount: -5 }, 400);
  await ben.json("POST", "wealth", { ...entry, day: inDays(3) }, 400);
  await ben.json("POST", "wealth", { ...entry, currency: "NGN" }, 400);
  await ben.json("POST", "wealth", { ...entry, kind: "worth", amount: -200 });
  await ben.json("POST", "wealth", { ...entry, kind: "given", amount: 150000, currency: "NGN", rate: 1500 });
  const { entries, rate } = await ben.json("GET", "wealth");
  const given = entries.find((item) => item.kind === "given");
  assert.deepEqual([given.usd, rate, entries.length], [100, 1500, 2]);
  assert.equal((await ada.json("GET", "wealth")).entries.length, 0);
  assert.equal((await ben.json("GET", "tracker")).days[day].money.giving, 1);
  await ada.json("DELETE", `wealth/${given.id}`);
  assert.equal((await ben.json("GET", "wealth")).entries.length, 2);
  await ben.json("DELETE", `wealth/${given.id}`);
  assert.equal((await ben.json("GET", "tracker")).days[day]?.money.giving, undefined);
});

test("only the super admin sees reasons, and only the Corner's admins correct a member's record", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const me = await boss.json("GET", "me");
  assert.deepEqual([me.is_admin, me.corner_role], [true, "super"]);
  const users = await boss.json("GET", "users");
  const idOf = (name) => users.find((user) => user.email === email(name)).id;
  const [benId, adaId] = [idOf("ben"), idOf("ada")];
  const path = `corner/members/${benId}`;
  const list = `corner/members?day=${day}`;
  const act = (action, values = {}, expected) => boss.json("PATCH", path, { action, ...values }, expected);

  // Ordinary admins and members see nothing, and can't get in through a password link or by changing roles.
  for (const [who, status] of [[visitor, 401], [ada, 403], [ben, 403], [admin, 403]]) {
    await who.json("GET", list, undefined, status);
    await who.json("GET", path, undefined, status);
    await who.json("PATCH", path, { action: "sign-again" }, status);
    await who.json("PUT", `corner/admins/${adaId}`, { admin: true }, status);
  }
  await admin.json("POST", `users/${benId}/password-link`, {}, 403);
  await admin.json("POST", `users/${me.user.id}/password-link`, {}, 403);
  await admin.json("PUT", `users/${me.user.id}/role`, { role: "user" }, 403);
  await boss.json("POST", `users/${benId}/password-link`, {});

  await ben.json("POST", "reading_plans", { kind: "book", title: "Book", author: "", total: 90, read_at: "21:00", start_day: day, end_day: inDays(8) });
  await ben.json("POST", "wealth", { kind: "income", day, amount: 777, currency: "USD" });
  const before = await boss.json("GET", path);
  assert.equal(before.tracker.days[inDays(-1)].review, NOTE);
  assert.equal(before.tracker.commitment.why, NOTE);
  const plan = before.plans[0];
  const planValues = { id: plan.id, today: day, title: "Book", total: 90, position: 0, end_day: plan.end_day, read_at: "21:00", stopped: false };
  await act("plan", { ...planValues, stopped: true });

  // A chosen admin sees habits, plans and money, without a trace of reasons or email.
  await boss.json("PUT", `corner/admins/${adaId}`, { admin: true });
  const shown = await ada.json("GET", path);
  assert.deepEqual([shown.can_edit, shown.wealth.entries.some((entry) => entry.amount === 777), shown.person.email, shown.plans.length, shown.tracker.days[day].counts.prayer], [true, true, null, 1, 30]);
  for (const secret of [NOTE, "Stopped by", email("ben")]) assert.ok(!JSON.stringify(shown).includes(secret), secret);
  const overview = await ada.json("GET", list);
  assert.deepEqual([overview.members.some((member) => member.id === benId), overview.admins], [true, null]);
  assert.ok(!JSON.stringify(overview).includes("@"));
  const help = (values, expected) => ada.json("PATCH", path, values, expected);
  await help({ action: "day", day: inDays(-1), counts: { prayer: 12 }, review: "" }, 403);
  await help({ action: "commitment", name: "Ben", why: "Mine", goal_usd: 1 }, 403);
  // The report shows leaders what everyone did, without reasons, and nobody else.
  const report = (who, query, expected) => who.json("GET", `corner/report?${query}`, undefined, expected);
  const asked = `today=${day}&day=${day}&span=day`;
  for (const [who, status] of [[visitor, 401], [ben, 403], [admin, 403]]) await report(who, asked, status);
  await report(ada, `today=${day}&day=x&span=week`, 400);
  await report(ada, `today=${day}&day=${day}&span=year`, 400);
  const lines = await report(ada, asked);
  const prayed = lines.find((line) => line.id === benId).spans.find((span) => span.key === "prayer");
  assert.deepEqual([prayed.total, prayed.of], [30, 1]);
  for (const secret of [NOTE, "@"]) assert.ok(!JSON.stringify(lines).includes(secret), secret);
  assert.ok((await ben.json("GET", "tracker")).days[day].hours.prayer < 24);

  // Every admin of the Corner restores and resets streaks, but nobody else does, and never their own or the super admin's.
  for (const [who, status] of [[visitor, 401], [ben, 403], [admin, 403]]) {
    await who.json("POST", "corner/streaks", { today: day, change: "reset" }, status);
    await who.json("PATCH", path, { action: "streak", today: day, change: "reset" }, status);
  }
  await ada.json("POST", "corner/streaks", { today: inDays(-5), change: "reset" }, 400);
  await ada.json("POST", "corner/streaks", { today: day, change: "erase" }, 400);
  const full = { bible: 3, prayer: 35, confession: 7, books: 15, building: 65 };
  const benNow = async () => (await ada.json("GET", list)).members.find((member) => member.id === benId);
  await help({ action: "day", day, counts: { ...full, bible: 8 } });
  assert.deepEqual([(await benNow()).full_days, (await benNow()).lost], [1, null]);
  assert.equal((await ada.json("POST", "corner/streaks", { today: day, change: "reset" })).people, 1);
  assert.deepEqual([(await benNow()).full_days, (await benNow()).lost], [0, { streak: 1, day: null, reason: null }]);
  await help({ action: "streak", today: day, change: "restore" });
  assert.equal((await benNow()).full_days, 1);
  await help({ action: "streak", today: day, change: "reset" });
  assert.equal((await ada.json("POST", "corner/streaks", { today: day, change: "restore" })).people, 1);
  assert.equal((await ada.json("POST", "corner/streaks", { today: day, change: "restore" })).people, 0);
  assert.equal((await benNow()).full_days, 1);
  await ada.json("PATCH", `corner/members/${me.user.id}`, { action: "streak", today: day, change: "reset" }, 403);
  await help({ action: "day", day, counts: { prayer: 30 } });
  // Only the super admin decides on one missed day beside its reason, and they can change their mind.
  const decide = { action: "decide", day: inDays(-1), verdict: "restored" };
  await help(decide, 403);
  const decided = (await boss.json("PATCH", path, decide)).tracker.days[inDays(-1)];
  assert.deepEqual([decided.verdict, decided.review], ["restored", NOTE]);
  await ben.json("POST", "tracker", { day, key: "prayer", count: 30 });
  assert.equal((await act("decide", { day: inDays(-1), verdict: "reset" })).tracker.days[inDays(-1)].verdict, "reset");
  await act("decide", { day: inDays(-9), verdict: "cleared" }, 404);
  await act("decide", { day: inDays(-1), verdict: "waiting" }, 400);
  const cleared = await act("decide", { day: inDays(-1), verdict: "cleared" });
  assert.deepEqual([cleared.tracker.days[inDays(-1)].verdict, cleared.tracker.days[inDays(-1)].review], ["cleared", NOTE]);
  assert.deepEqual(cleared.tracker.days[inDays(-1)].counts, decided.counts);
  const helped = await help({ action: "day", day: inDays(-1), counts: { prayer: 12 } });
  assert.deepEqual([helped.tracker.days[inDays(-1)].counts.prayer, JSON.stringify(helped).includes(NOTE)], [12, false]);
  assert.equal((await help({ action: "commitment", name: "Ben", goal_usd: 15000 })).tracker.commitment.goal_usd, 15000);
  const kept = await boss.json("GET", path);
  assert.deepEqual([kept.tracker.days[inDays(-1)].review, kept.tracker.commitment.why], [NOTE, NOTE], "an admin's change keeps the reasons");
  // Nobody but the super admin corrects an admin's own record or the super admin's.
  for (const [who, id] of [[ada, adaId], [boss, me.user.id]]) {
    await who.json("POST", "tracker/commitment", { name: "Name", why: NOTE, goal_usd: 10000, signed_day: day });
    assert.equal((await ada.json("GET", `corner/members/${id}`)).can_edit, false);
    await ada.json("PATCH", `corner/members/${id}`, { action: "sign-again" }, 403);
  }
  await ada.json("GET", `${path}/notes/${plan.id}`, undefined, 403);
  await admin.json("POST", `users/${adaId}/password-link`, {}, 403);
  assert.deepEqual((await boss.json("GET", list)).admins.map((person) => person.id), [adaId]);

  // Corrections pass the member's own limits, but not what makes sense.
  assert.equal((await act("plan", { ...planValues, end_day: inDays(80), position: 40 })).plans[0].position, 40);
  await act("plan", { ...planValues, end_day: inDays(-2) }, 400);
  await act("plan", { ...planValues, position: 91 }, 400);
  await act("day", { day: inDays(-20), counts: { prayer: 45, unknown: 3 }, review: "Travelling" });
  await act("day", { day: inDays(3), counts: {}, review: "" }, 400);
  await act("day", { day, counts: { "prayer.x": 1 }, review: "" }, 400);
  const past = (await ben.json("GET", "tracker")).days[inDays(-20)];
  assert.deepEqual([past.counts, past.review], [{ prayer: 45 }, "Travelling"]);
  const eased = await act("habits", { today: day, habits: before.tracker.habits.map((habit) => (habit.key === "prayer" ? { ...habit, goal: 10 } : habit)) });
  assert.deepEqual([eased.tracker.least, eased.tracker.habits.find((habit) => habit.key === "prayer").goal], [{ prayer: 10 }, 10]);
  assert.equal((await act("commitment", { name: "Ben", why: NOTE, goal_usd: 20000 })).tracker.commitment.goal_usd, 20000);
  const income = before.wealth.entries.find((entry) => entry.amount === 777);
  const corrected = await act("money", { id: income.id, entry: { kind: "income", day, amount: 1500, currency: "NGN", rate: 1500 } });
  assert.equal(corrected.wealth.entries.find((entry) => entry.id === income.id).usd, 1);
  await act("delete-money", { id: income.id });
  assert.equal((await act("delete-plan", { id: plan.id })).plans.length, 0);
  assert.equal((await act("add-plan", { plan: { kind: "bible", scope: "gospels", read_at: "05:00", start_day: day, end_day: inDays(20) } })).plans.length, 1);
  assert.equal((await act("sign-again")).tracker.commitment, null);
  assert.ok((await boss.json("GET", list)).members.some((member) => member.id === benId && !member.signed));

  await boss.json("PUT", `corner/admins/${adaId}`, { admin: false });
  await ada.json("GET", path, undefined, 403);
});

test("letters are only for admins, and the letterhead keeps what was saved", async () => {
  const details = { motto: "M", phone: "1", email: "a@example.com", address: "Jos", website: "https://example.com", telegram: "", whatsapp: "", signatory: "Ada", role: "Lead" };
  const calls = [["GET", "letters/letterhead"], ["PUT", "letters/letterhead", details], ["POST", "letters/edit", { text: "Dear Sir, we are glad to write.", level: "correct" }], ["POST", "letters/read", { image: "AAAA" }]];
  for (const [method, path, body] of calls) {
    await visitor.json(method, path, body, 401);
    await ada.json(method, path, body, 403);
  }
  await admin.json("PUT", "letters/letterhead", { ...details, website: "javascript:alert(1)" }, 400);
  await admin.json("PUT", "letters/letterhead", details);
  assert.deepEqual(await admin.json("GET", "letters/letterhead"), details);
});

test("the media workspace is only for its team", async () => {
  const items = {
    media_tasks: { title: "Flyer", kind: "flyer", due: "2026-12-27", link: "https://drive.google.com/x" },
    media_services: { title: "Sunday service", date: "2026-12-27" },
    media_files: { title: "Camp", url: "https://drive.google.com/x", kind: "photos" },
  };
  const benId = (await ben.json("GET", "me")).user.id;
  await ben.json("PUT", `users/${benId}/media-team`, { member: true }, 403);
  for (const path of [...Object.keys(items), "media/team", "media/moments", "media/voice?message=x&from=0&seconds=10"]) {
    await visitor.json("GET", path, undefined, 401);
    await ben.json("GET", path, undefined, 403);
  }
  await ben.json("POST", "media_tasks", items.media_tasks, 403);
  await ben.json("POST", "media/caption", { about: "Sunday service", platform: "WhatsApp", tone: "Warm" }, 403);
  await ben.json("POST", "media/voice/words", { message: "x", from: 0, seconds: 10 }, 403);
  await ben.json("POST", "media/song", { link: "https://files.example/song.mp3" }, 403);

  await admin.json("PUT", `users/${benId}/media-team`, { member: true });
  assert.deepEqual([(await ben.json("GET", "me")).is_media, (await ben.json("GET", "me")).is_admin], [true, false]);
  const team = await ben.json("GET", "media/team");
  assert.ok(team.some((person) => person.id === benId));
  assert.ok(!JSON.stringify(team).includes("@example.com"));
  await ben.json("POST", "announcements", { title: "T", content: "C" }, 403);

  const made = {};
  for (const [path, body] of Object.entries(items)) made[path] = await ben.json("POST", path, body);
  assert.equal(made.media_tasks.stage, "idea");
  assert.ok(Array.isArray(await ben.json("GET", "media/moments")));
  await ben.json("GET", "media/voice?message=x&from=0&seconds=10", undefined, 404);
  for (const link of ["https://127.0.0.1/a.mp3", "https://169.254.169.254/latest", "https://[::1]/a.mp3", "https://[::ffff:127.0.0.1]/a.mp3", "https://2130706433/a.mp3", "http://localhost:3000/a.mp3", "file:///etc/passwd", "https://youtu.be/abc"]) {
    await ben.json("POST", "media/song", { link }, 400);
  }
  await ben.json("GET", "media/voice?message=x&from=0&seconds=600", undefined, 400);
  await ben.json("POST", "media_files", { ...items.media_files, url: "javascript:alert(1)" }, 400);
  const folder = { title: "Drive", kind: "drive", url: "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn?usp=sharing" };
  await ben.json("POST", "media_files", { ...folder, url: "https://elsewhere.example/drive/folders/1AbCdEfGhIjKlMn" }, 400);
  await ben.json("DELETE", `media_files/${(await ben.json("POST", "media_files", folder)).id}`);
  await ben.json("PATCH", `media_tasks/${made.media_tasks.id}`, { stage: "elsewhere" }, 400);
  assert.equal((await ben.json("PATCH", `media_tasks/${made.media_tasks.id}`, { stage: "doing" })).due, "2026-12-27");

  // Two people save different parts of the same service at once.
  const service = `media_services/${made.media_services.id}`;
  await Promise.all([ben.json("PATCH", service, { check_power: true }), admin.json("PATCH", service, { crew_camera: benId })]);
  const saved = (await ben.json("GET", "media_services")).find((item) => item.id === made.media_services.id);
  assert.deepEqual([saved.check_power, saved.crew_camera, saved.check_sound], [true, benId, false]);

  for (const path of Object.keys(items)) await ben.json("DELETE", `${path}/${made[path].id}`);
  await admin.json("PUT", `users/${benId}/media-team`, { member: false });
  await ben.json("GET", "media_tasks", undefined, 403);
});

test("only admins message many people, and an opt-out is always kept", async () => {
  const message = { channel: "whatsapp", body: "Hello {name}", audience: "Test", people: [
    { name: "Ada", to: "2348031234567" }, { name: null, to: "+234 803 123 4567" }, { name: "Ben", to: "2348051234567" }, { name: "Bad", to: "12" },
  ] };
  for (const [method, path, body] of [["GET", "mailings"], ["POST", "mailings", message], ["GET", "opt-outs"], ["POST", "opt-outs", { channel: "email", to: "a@example.com" }], ["POST", "mailings/test", { subject: "S", body: "B" }]]) {
    await visitor.json(method, path, body, 401);
    await ada.json(method, path, body, 403);
  }
  await admin.json("POST", "opt-outs", { channel: "whatsapp", to: "0805 123 4567" });
  const mailing = await admin.json("POST", "mailings", message);
  assert.deepEqual(mailing.counts, { waiting: 1, opted_out: 1 });
  await ada.json("GET", `mailings/${mailing.id}/people`, undefined, 403);
  const [first] = (await admin.json("GET", `mailings/${mailing.id}/people`)).filter((person) => person.status === "waiting");
  assert.deepEqual([first.name, first.to], ["Ada", "2348031234567"]);
  await ada.json("PATCH", `mailings/${mailing.id}/people/${first.id}`, { status: "sent" }, 403);
  await admin.json("PATCH", `mailings/${mailing.id}/people/${first.id}`, { status: "sent" });
  await admin.json("POST", `mailings/${mailing.id}/send`, {}, 400);
  const listed = (await admin.json("GET", "mailings")).mailings.find((item) => item.id === mailing.id);
  assert.deepEqual(listed.counts, { sent: 1, opted_out: 1 });
  await admin.json("DELETE", "opt-outs?channel=whatsapp&to=2348051234567");
  // A WhatsApp record's id must not work as an email link, and guesses get nothing.
  await visitor.json("POST", `unsubscribe/${first.id}`, {}, 404);
  await visitor.json("GET", "cron/mailings", undefined, 401);
});

test("only admins read and correct what GospelBuddy knows about a message", async () => {
  const message = await admin.json("POST", "messages", { title: `Faith ${run}`, date: inDays(0), audio_url: "/audio/none.mp3", speaker: "Pastor", is_voice_note: false });
  const path = `recordings/${message.id}`;
  const notes = { summary: "About faith.", points: [[90, "Faith comes by hearing."], [30, "God is good."]] };
  for (const [who, status] of [[visitor, 401], [ada, 403]]) {
    await who.json("GET", "recordings", undefined, status);
    await who.json("GET", path, undefined, status);
    await who.json("PUT", path, notes, status);
    await who.json("POST", path, {}, status);
  }
  await admin.json("PUT", path, { ...notes, points: [[-1, "x"]] }, 400);
  await admin.json("PUT", path, { ...notes, points: [[1, "  "]] }, 400);
  await admin.json("PUT", path, { ...notes, points: Array.from({ length: 61 }, () => [1, "x"]) }, 400);
  await admin.json("PUT", path, notes);
  assert.deepEqual((await admin.json("GET", path)).notes, { summary: "About faith.", points: [[30, "God is good."], [90, "Faith comes by hearing."]] });
  await admin.json("DELETE", `messages/${message.id}`);
  await admin.json("GET", path, undefined, 404);
});

test("the learning manual opens in order, and drafts and reports stay where they belong", async () => {
  const chapter = (title, extra = {}) => ({ subject: "Wealth", title, speaker: "", intro: "", message_id: null, audio_link: "", text: "[0:10] First words.\n\n[1:20] More words.", ...extra });
  const report = { learned: `What I learned ${"about giving ".repeat(5)}`, action: `What I will do ${"every week ".repeat(5)}` };
  for (const [method, path, body] of [["GET", "manual/desk"], ["POST", "manual/desk", chapter("No")], ["PUT", "manual/desk", { ids: ["x"] }], ["GET", "manual/desk/x"], ["DELETE", "manual/desk/x"], ["GET", "manual/recordings/x"], ["POST", "manual/recordings/x", {}]]) {
    await visitor.json(method, path, body, 401);
    await ben.json(method, path, body, 403);
  }
  await visitor.json("GET", "manual", undefined, 401);
  await admin.json("POST", "manual/desk", chapter("Empty", { text: "  " }), 400);
  await admin.json("POST", "manual/desk", chapter("Other", { subject: "Nonsense" }), 400);
  await admin.json("POST", "manual/desk", chapter("Link", { audio_link: "javascript:alert(1)" }), 400);
  await admin.json("POST", "manual/desk", chapter("Gone", { message_id: "missing" }), 404);
  await admin.json("POST", "manual/recordings/missing", {}, 404);

  const [one, two] = [(await admin.json("POST", "manual/desk", chapter("One"))).id, (await admin.json("POST", "manual/desk", chapter("Two"))).id];
  assert.ok(!(await ben.json("GET", "manual")).some((item) => item.id === one), "a draft is not shown");
  await ben.json("GET", `manual/${one}`, undefined, 404);
  await admin.json("PUT", "manual/desk", { ids: [two, one] });
  for (const id of [one, two]) await admin.json("PATCH", `manual/desk/${id}`, { published: true });
  assert.deepEqual((await ben.json("GET", "manual")).map((item) => [item.id, item.open]), [[two, true], [one, false]]);

  await ben.json("GET", `manual/${one}`, undefined, 403);
  await ben.json("PUT", `manual/${one}/report`, report, 403);
  await ben.json("PUT", `manual/${two}/report`, { ...report, action: "Later" }, 400);
  await Promise.all([1, 2].map(() => ben.json("PUT", `manual/${two}/report`, report)));
  assert.deepEqual((await ben.json("GET", `manual/${one}`)).paragraphs, [{ at: 10, text: "First words." }, { at: 80, text: "More words." }]);
  assert.equal((await ada.json("GET", `manual/${two}`)).report, null, "a report belongs to one member");

  // Leaders of the Corner read it, and the chapter can't be deleted from under it.
  const benId = (await boss.json("GET", "users")).find((user) => user.email === email("ben")).id;
  assert.deepEqual((await boss.json("GET", `corner/members/${benId}`)).reports.map((item) => [item.title, item.learned]), [["Two", report.learned.trim()]]);
  await admin.json("DELETE", `manual/desk/${two}`, undefined, 400);
  await admin.json("PATCH", `manual/desk/${two}`, { published: false });
  await admin.json("DELETE", `manual/desk/${one}`);
  assert.deepEqual(await ben.json("GET", "manual"), []);
});

test("the Corner's leaders write to one billionaire or to all, and nobody else reads it", async () => {
  const users = await boss.json("GET", "users");
  const idOf = (name) => users.find((user) => user.email === email(name)).id;
  const ids = Object.fromEntries(["ben", "ada", "admin"].map((name) => [name, idOf(name)]));
  for (const name of ["ben", "ada"]) await boss.json("PUT", `corner/access/${ids[name]}`, { approved: true });
  await boss.json("PUT", `corner/admins/${ids.ada}`, { admin: true });
  await boss.json("PUT", `corner/access/${ids.admin}`, { approved: false });
  const send = (who, to, body, expected) => who.json("POST", "corner/messages", { to, body }, expected);
  const find = async (who, body, list = "received") => (await who.json("GET", "corner/messages"))[list]?.find((message) => message.body === body);

  // Only leaders send, and only to people in the Corner.
  await visitor.json("GET", "corner/messages", undefined, 401);
  await admin.json("GET", "corner/messages", undefined, 403);
  await send(ben, ids.ada, "Hi", 403);
  await send(admin, null, "Hi", 403);
  await send(ada, ids.admin, "Hi", 404);
  await send(ada, ids.ada, "Hi", 400);
  await send(ada, ids.ben, "  ", 400);

  const [one, all, own] = ["one", "all", "own"].map((word) => `${word} ${run}`);
  assert.equal((await send(ada, ids.ben, one)).people, 1);
  assert.ok((await send(boss, null, all)).people >= 2);
  await send(boss, ids.ada, own);
  const got = await find(ben, one);
  assert.deepEqual([got.everyone, got.read, (await find(ben, all)).everyone, await find(ben, own)], [false, false, true, undefined]);
  assert.equal((await ben.json("GET", "corner/messages")).sent, null);
  assert.equal(await find(boss, all), undefined);

  // Admins see only what they sent; the super admin sees everything that was sent.
  assert.deepEqual([(await find(ada, one, "sent")).read_by, await find(ada, own, "sent"), (await find(boss, one, "sent")).people], [0, undefined, 1]);

  await admin.json("PUT", `corner/messages/${got.id}`, {}, 403);
  await ada.json("PUT", `corner/messages/${got.id}`, {}, 404);
  await ben.json("PUT", `corner/messages/${got.id}`, {});
  await ben.json("PUT", `corner/messages/${got.id}`, {});
  assert.deepEqual([(await find(ben, one)).read, (await find(ada, one, "sent")).read_by], [true, 1]);

  const everyone = await find(ben, all);
  await ben.json("DELETE", `corner/messages/${got.id}`, undefined, 403);
  await ada.json("DELETE", `corner/messages/${everyone.id}`, undefined, 404);
  await boss.json("DELETE", `corner/messages/${got.id}`);
  assert.equal(await find(ben, one), undefined);
  await boss.json("PUT", `corner/admins/${ids.ada}`, { admin: false });
});

test("the Corner's leaders set reading for everyone, beside their own plans", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const users = await boss.json("GET", "users");
  const idOf = (name) => users.find((user) => user.email === email(name)).id;
  for (const name of ["ben", "ada"]) await boss.json("PUT", `corner/access/${idOf(name)}`, { approved: true });
  await boss.json("PUT", `corner/admins/${idOf("ada")}`, { admin: true });
  const set = (who, values, expected) => who.json("POST", "corner/challenges", { scope: "proverbs", months: 1, monthly: false, start_day: day, ...values }, expected);
  const list = async () => (await ada.json("GET", `corner/members?day=${day}`)).challenges;
  const plansOf = async (who) => (await who.json("GET", "reading_plans")).filter((plan) => plan.challenge_id);

  await set(visitor, {}, 401);
  await set(ben, {}, 403);
  await set(ada, { scope: "custom" }, 400);
  await set(ada, { months: 0 }, 400);
  await set(ada, { start_day: inDays(-9) }, 400);
  await set(ada, {});
  await set(ada, {}, 409);
  await set(ada, { scope: "chronological", months: 12, start_day: inDays(20) });

  const [proverbs, bible] = await plansOf(ben);
  assert.deepEqual([proverbs.title, proverbs.total, proverbs.start_day, bible.total, bible.start_day], ["Proverbs", 31, day, 1189, inDays(20)]);
  assert.equal((await plansOf(ben)).length, 2, "opening the plans again adds nothing");
  assert.equal((await plansOf(boss)).length, 2);

  // Members can't change it, and can still have a plan of their own.
  const path = `reading_plans/${proverbs.id}`;
  await ben.json("PATCH", path, { action: "stop", reason: NOTE }, 403);
  await ben.json("PATCH", path, { action: "length", today: day, end_day: inDays(3), reason: NOTE }, 403);
  await ben.json("DELETE", path, undefined, 403);
  await boss.json("PATCH", `corner/members/${idOf("ben")}`, { action: "delete-plan", id: proverbs.id }, 400);
  // An earlier test left one behind.
  for (const { id } of (await ben.json("GET", "reading_plans")).filter((plan) => plan.kind === "bible" && !plan.challenge_id)) await boss.json("PATCH", `corner/members/${idOf("ben")}`, { action: "delete-plan", id });
  const own = await ben.json("POST", "reading_plans", { kind: "bible", scope: "psalms", read_at: "05:00", start_day: day, end_day: inDays(29) });
  await ben.json("POST", "reading_plans", { kind: "bible", scope: "acts", read_at: "05:00", start_day: day, end_day: inDays(5) }, 400);

  // One chapter counts, but does not finish the habit of three.
  const read = await ben.json("POST", `${path}/progress`, { day, position: 1, note: NOTE });
  assert.equal(read.position, 1);
  assert.deepEqual((await ben.json("GET", "tracker")).days[day].plans[proverbs.id], { habit: "bible", count: 1, done: false });

  const [first] = await list();
  assert.deepEqual([first.title, first.people >= 3, first.finished, first.share > 0], ["Proverbs", true, 0, true]);

  await ben.json("DELETE", `corner/challenges/${first.id}`, undefined, 403);
  for (const { id } of await list()) await ada.json("DELETE", `corner/challenges/${id}`);
  await ada.json("DELETE", `corner/challenges/${first.id}`, undefined, 404);
  const left = await plansOf(ben);
  assert.deepEqual([left.length, left[0].position, Boolean(left[0].stopped_at), (await plansOf(boss)).length], [1, 1, true, 0]);
  await ben.json("DELETE", `reading_plans/${own.id}`);
  await boss.json("PUT", `corner/admins/${idOf("ada")}`, { admin: false });
});

test("people delete their own account, admins delete others, and nothing of theirs stays", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const name = `Goner ${run}`;
  const newcomer = async (key) => {
    const who = person();
    await join(who, email(key), name);
    return { who, id: (await who.json("GET", "me")).user.id };
  };
  const fill = async ({ who, id }) => {
    await boss.json("PUT", `corner/access/${id}`, { approved: true });
    await who.json("POST", "tracker/commitment", { name, why: NOTE, goal_usd: 1000, signed_day: day });
    await who.json("POST", "wealth", { kind: "income", day, amount: 5, currency: "USD" });
    await boss.json("POST", "corner/messages", { to: id, body: name });
    const audio = await upload(who, "vision-audio", "audio/webm", Buffer.from("sound"));
    await who.json("PATCH", "me", { avatar_url: await upload(who, "avatar", "image/png", Buffer.from("face")) });
    await who.json("POST", "visions_dreams", { title: name, description: "D", category: "dream", status: "new", date_received: day, audio_url: audio });
    await who.json("POST", "testimonies", { testimony: name });
    await who.json("POST", "prayer_requests", { prayer: name, is_anonymous: false });
    await who.json("POST", "donations", { donor_name: name, donor_email: email("gift"), donor_phone: "1", amount: 700, payment_method: "ussd" });
    const program = await newProgram({ max_participants: 1 });
    await who.json("POST", "registrations", form(program, { name }));
    return { audio, program };
  };
  const gone = async ({ who }, { audio, program }, key) => {
    assert.equal(await who.json("GET", "me"), null);
    await who.json("POST", "auth/signin", { email: email(key), password: PASSWORD }, 401);
    for (const path of ["users", "testimonies", "prayer_requests", "visions_dreams", "registrations"]) assert.ok(!JSON.stringify(await admin.json("GET", path)).includes(name), path);
    assert.ok(!JSON.stringify(await boss.json("GET", "corner/messages")).includes(name), "messages");
    assert.ok(JSON.stringify(await admin.json("GET", "donations")).includes(name), "gifts are the ministry's money record");
    assert.equal((await fetch(BASE + audio)).status, 404);
    // Their place in the programme is free again.
    const reg = await ada.json("POST", "registrations", form(program));
    await admin.json("DELETE", `registrations/${reg.id}`);
  };

  const self = await newcomer("self");
  const left = await fill(self);
  await visitor.json("DELETE", "me", { password: PASSWORD }, 401);
  await self.who.json("DELETE", "me", { password: "wrong" }, 400);
  await self.who.json("DELETE", "me", { password: PASSWORD });
  await gone(self, left, "self");

  const other = await newcomer("other");
  const kept = await fill(other);
  await ben.json("DELETE", `users/${other.id}`, undefined, 403);
  await visitor.json("DELETE", `users/${other.id}`, undefined, 401);
  await admin.json("DELETE", `users/${other.id}`);
  await gone(other, kept, "other");
  await admin.json("DELETE", `users/${other.id}`, undefined, 404);

  // Admins can't delete each other or themselves by this way, and the super admin always stays.
  const [adminId, bossId] = [(await admin.json("GET", "me")).user.id, (await boss.json("GET", "me")).user.id];
  const helper = await newcomer("helper");
  await admin.json("PUT", `users/${helper.id}/role`, { role: "admin" });
  await admin.json("DELETE", `users/${helper.id}`, undefined, 403);
  await admin.json("DELETE", `users/${adminId}`, undefined, 400);
  await admin.json("DELETE", `users/${bossId}`, undefined, 403);
  await boss.json("DELETE", "me", { password: PASSWORD }, 403);
  await boss.json("DELETE", `users/${helper.id}`);
});

test("only the super admin sets seasons, and members launch into one that has begun", async () => {
  const day = new Date().toISOString().slice(0, 10);
  const boss = person();
  await boss.json("POST", "auth/signin", { email: process.env.SUPER_ADMIN_EMAIL ?? "super@example.com", password: PASSWORD });
  for (const [who, status] of [[visitor, 401], [ben, 403], [admin, 403]]) {
    await who.json("POST", "corner/seasons", { name: "No", start_day: day }, status);
    await who.json("DELETE", "corner/seasons/x", undefined, status);
  }
  await boss.json("POST", "corner/seasons", { name: "Late", start_day: inDays(-9) }, 400);
  await boss.json("POST", "corner/seasons", { name: "", start_day: day }, 400);
  await boss.json("POST", "corner/seasons", { name: "Harvest", start_day: inDays(30) });
  await boss.json("POST", "corner/seasons", { name: "Again", start_day: inDays(30) }, 409);
  await boss.json("POST", "corner/seasons", { name: "Increase", start_day: day });
  const { seasons } = await boss.json("GET", `corner/members?day=${day}`);
  assert.deepEqual(seasons.map((season) => season.name), ["Increase", "Harvest"]);

  await visitor.json("POST", "tracker/season", { day, id: seasons[0].id }, 401);
  await ben.json("POST", "tracker/season", { day, id: seasons[1].id }, 404);
  await ben.json("POST", "tracker/season", { day, id: seasons[0].id });
  const tracker = await ben.json("GET", "tracker");
  assert.deepEqual([tracker.launched, tracker.seasons.length, tracker.days[day].counts.prayer], [seasons[0].id, 2, 30], "records stay");
  for (const { id } of seasons) await boss.json("DELETE", `corner/seasons/${id}`);
  await boss.json("DELETE", `corner/seasons/${seasons[0].id}`, undefined, 404);
});
