/*
 * Checks birthdays on a running copy of the site. Run it like backend.test.mjs, against an empty test database.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

const BASE = process.env.TEST_URL ?? "http://localhost:3000";
const PASSWORD = "correct horse";
const run = randomBytes(4).toString("hex");

/** Someone whose birthday was `ago` days ago in Nigeria. */
async function member(name, ago) {
  const day = new Date(Date.now() + 3_600_000 - ago * 86_400_000);
  let cookie = "";
  const json = async (method, path, body, expected = 200) => {
    const raw = body instanceof Uint8Array;
    const response = await fetch(`${BASE}/api/${path}`, {
      method,
      headers: { cookie, "x-forwarded-for": `birthdays-${run}`, "Content-Type": raw ? "application/octet-stream" : "application/json" },
      body: raw ? body : body && JSON.stringify(body),
    });
    const set = response.headers.getSetCookie().find((value) => value.startsWith("ybfi_session="));
    if (set) cookie = set.split(";")[0];
    const data = await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  };
  await json("POST", "auth/signup", { email: `${name}-${run}@example.com`, password: PASSWORD, display_name: `${name}-${run}` });
  const { id: picture } = await json("POST", "files", { kind: "avatar", name: "me.jpg", type: "image/jpeg", size: 50 });
  await json("PUT", `files/${picture}/0`, new Uint8Array(randomBytes(50)));
  const { url: avatar_url } = await json("POST", `files/${picture}/finish`);
  await json("PUT", "me/details", {
    avatar_url,
    full_name: `Private ${name}`, phone: "0803 000 0000", street: "9 Hidden Street", city: "Jos", state: "Plateau", country: "Nigeria",
    gender: "female", birth_day: day.getUTCDate(), birth_month: day.getUTCMonth() + 1,
  });
  const id = (await json("GET", "me")).user.id;
  return { id, json, see: async (person) => (await json("GET", "birthdays")).find((item) => item.id === person.id) };
}

test("members celebrate a birthday together", async () => {
  const [ada, late, old, ben, eve] = await Promise.all([member("ada", 0), member("late", 7), member("old", 8), member("ben", 100), member("eve", 100)]);
  const visitor = await fetch(`${BASE}/api/birthdays`);
  assert.equal(visitor.status, 401);

  const card = await ben.see(ada);
  assert.deepEqual([card.name, card.days_ago, card.is_mine, card.seen, card.prayer_count, card.wishes], [`ada-${run}`, 0, false, false, 0, []]);
  assert.equal((await ben.see(late)).days_ago, 7);
  assert.equal(await ben.see(old), undefined);
  assert.equal(await old.see(old), undefined, "nothing to read, so it isn't kept");
  assert.equal(await eve.see(ben), undefined);
  // Only the name, the picture and the day are shared.
  assert.doesNotMatch(JSON.stringify(await ben.json("GET", "birthdays")), /Hidden Street|Private|0803|@example/);

  await ben.json("POST", `birthdays/${ada.id}/seen`);
  assert.deepEqual([(await ben.see(ada)).seen, (await eve.see(ada)).seen], [true, false]);

  await ben.json("POST", `birthdays/${ada.id}/pray`);
  await ben.json("POST", `birthdays/${ada.id}/pray`);
  await ada.json("POST", `birthdays/${ada.id}/pray`, undefined, 400);
  assert.deepEqual([(await ada.see(ada)).prayer_count, (await ben.see(ada)).prayed_by_me, (await eve.see(ada)).prayed_by_me], [1, true, false]);

  await ben.json("POST", `birthdays/${ada.id}/wishes`, { text: " Many happy returns " });
  await ben.json("POST", `birthdays/${ada.id}/wishes`, { text: "Second" });
  await ben.json("POST", `birthdays/${ada.id}/wishes`, { text: "" }, 400);
  await ben.json("POST", `birthdays/${ada.id}/wishes`, { text: "x".repeat(501) }, 400);
  for (const path of ["seen", "pray"]) await ben.json("POST", `birthdays/${old.id}/${path}`, undefined, 404);
  await ben.json("POST", `birthdays/${old.id}/wishes`, { text: "Too late" }, 404);
  await ben.json("POST", "birthdays/nobody/wishes", { text: "Hello" }, 404);

  const [first, second] = (await ada.see(ada)).wishes;
  assert.deepEqual([first.text, first.name, first.can_remove], ["Many happy returns", `ben-${run}`, true]);
  assert.equal((await eve.see(ada)).wishes[0].can_remove, false);
  await eve.json("DELETE", `birthdays/${ada.id}/wishes/${first.id}`, undefined, 403);
  await eve.json("DELETE", `birthdays/${eve.id}/wishes/${first.id}`, undefined, 404);
  await ada.json("DELETE", `birthdays/${ada.id}/wishes/${first.id}`);
  await ben.json("DELETE", `birthdays/${ada.id}/wishes/${second.id}`);
  await ben.json("DELETE", `birthdays/${ada.id}/wishes/${second.id}`, undefined, 404);

  // A deleted account takes its wishes and prayers with it.
  await ben.json("POST", `birthdays/${ada.id}/wishes`, { text: "Goodbye" });
  await ben.json("DELETE", "me", { password: PASSWORD });
  const after = await eve.see(ada);
  assert.deepEqual([after.wishes, after.prayer_count], [[], 0]);
  await ada.json("DELETE", "me", { password: PASSWORD });
  assert.equal(await eve.see(ada), undefined);
});
