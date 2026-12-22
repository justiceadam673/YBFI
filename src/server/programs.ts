import "server-only";
import { z } from "zod";
import { formatMoment, isDeadlinePassed } from "@/lib/dates";
import { opensLater } from "@/lib/programs";
import { DESIGN_COUNT } from "@/lib/tagDesigns";
import { nameOf, type CurrentUser } from "./auth";
import { col, newId, now, toPublic, type Doc } from "./db";
import { deleteFiles } from "./files";
import { HttpError } from "./http";
import { nextParticipantCode } from "./participantCode";
import { fields } from "./resources";

const { text, optional, email, day, file } = fields;

export const programInput = z.object({
  title: text(200),
  description: optional(10_000),
  image_url: file.nullish().transform((v) => v || null),
  start_date: day,
  end_date: day,
  registration_deadline: day,
  registration_opens_at: z.iso.datetime({ error: "Please choose a date and time" }).nullish().transform((v) => (v ? new Date(v).toISOString() : null)),
  location: optional(300),
  max_participants: z.number().int().positive().max(1_000_000).nullish().transform((v) => v ?? null),
  is_active: z.boolean(),
  custom_fields: z.array(z.object({ id: text(60), label: text(200), required: z.boolean().default(false) })).max(30),
});

/** Refuses a programme whose registration would close before it opens. */
export function checkOpening(program: { registration_opens_at?: string | null; registration_deadline?: string }) {
  const { registration_opens_at: opens, registration_deadline: deadline } = program;
  if (opens && deadline && isDeadlinePassed(deadline, Date.parse(opens))) {
    throw new HttpError(400, "Registration must open before the last day to register.");
  }
}

const person = {
  name: text(200),
  phone: text(40),
  gender: text(20),
  denomination: optional(200),
  special_request: optional(3000),
  role: z.string().trim().max(100).nullish().transform((v) => v || "Participant"),
};

export const registrationInput = z.object({
  program_id: text(60),
  email,
  ...person,
  custom_field_values: z.record(z.string().max(60), z.string().max(2000)).default({}),
});

export const walkInInput = z.object({ program_id: text(60), email: email.or(z.literal("")).nullish(), ...person });

/** What an admin may change on a registration. */
export const adminPatch = z.object({ email, ...person, tag_status: z.enum(["pending", "approved"]), is_coordinator: z.boolean(), notify: z.literal(true) });

/** What members may change on their own registration. Never the role, the approval or being a coordinator. */
export const ownerPatch = z.object({
  photo_url: file,
  tag_design: z.number().int().min(1).max(DESIGN_COUNT).nullable(),
  notice_seen: z.literal(true),
});

const HIDDEN = ["user_id", "member_key", "reminders_sent"];

/** Adds each registration's program, the shape the pages expect. */
export async function withPrograms(registrations: Doc[]) {
  const ids = [...new Set(registrations.map((r) => r.program_id))];
  const programs = await (await col("programs")).find({ _id: { $in: ids } }).toArray();
  const byId = new Map(programs.map((p) => [p._id, p]));
  return registrations.map((r) => {
    const p = byId.get(r.program_id);
    return {
      ...toPublic(r, HIDDEN),
      programs: p ? { title: p.title, image_url: p.image_url, start_date: p.start_date, end_date: p.end_date, location: p.location } : null,
    };
  });
}

/** Takes one place in the program, or refuses when it is full. One atomic step, so two people can't take the last place. */
async function takePlace(programId: string) {
  const taken = await (await col("programs")).updateOne(
    { _id: programId, $or: [{ max_participants: null }, { $expr: { $lt: [{ $ifNull: ["$registration_count", 0] }, "$max_participants"] } }] },
    { $inc: { registration_count: 1 } },
  );
  if (!taken.modifiedCount) throw new HttpError(409, "This program is full.");
}

const releasePlace = async (programId: string) =>
  (await col("programs")).updateOne({ _id: programId, registration_count: { $gt: 0 } }, { $inc: { registration_count: -1 } });

async function insert(program: Doc, build: (code: string) => Doc) {
  await takePlace(program._id);
  const registrations = await col("program_registrations");
  try {
    for (let attempt = 0; ; attempt += 1) {
      const doc = build(await nextParticipantCode({ title: program.title, start_date: program.start_date }));
      try {
        await registrations.insertOne(doc);
        return doc;
      } catch (error: any) {
        if (error?.code !== 11000) throw error;
        if (error.keyPattern?.member_key) throw new HttpError(409, "You have already registered for this program.");
        if (attempt >= 4) throw error; // The code was taken; try another one.
      }
    }
  } catch (error) {
    await releasePlace(program._id);
    throw error;
  }
}

const blank = { photo_url: null, tag_sent_at: null, tag_notified_at: null, tag_notice_seen_at: null };

export async function registerMember(user: CurrentUser, input: z.output<typeof registrationInput>) {
  const program = await (await col("programs")).findOne({ _id: input.program_id });
  if (!program || !program.is_active) throw new HttpError(404, "This program is not open.");
  if (opensLater(program.registration_opens_at)) {
    throw new HttpError(409, `Registration opens on ${formatMoment(program.registration_opens_at)}, Nigerian time.`);
  }
  if (isDeadlinePassed(program.registration_deadline)) throw new HttpError(409, "Registration for this program has closed.");
  const customFields: { id: string; label: string; required: boolean }[] = program.custom_fields ?? [];
  const answers: Record<string, string> = {};
  for (const field of customFields) {
    const answer = input.custom_field_values[field.id]?.trim();
    if (answer) answers[field.id] = answer;
    else if (field.required) throw new HttpError(400, `Please fill in "${field.label}".`);
  }
  return insert(program, (code) => ({
    _id: newId(), ...input, ...blank,
    custom_field_values: answers,
    user_id: user.id,
    member_key: `${program._id}:${user.id}`,
    participant_code: code,
    tag_status: "pending",
    created_at: now(),
  }));
}

export async function registerWalkIn(admin: CurrentUser, input: z.output<typeof walkInInput>) {
  const program = await (await col("programs")).findOne({ _id: input.program_id });
  if (!program) throw new HttpError(404, "Program not found");
  return insert(program, (code) => ({
    _id: newId(), ...input, ...blank,
    email: input.email || `${code.toLowerCase()}@walkin.ybfi`,
    custom_field_values: {},
    // Not the admin's own registration, so it carries no user_id.
    user_id: null,
    added_by: nameOf(admin),
    participant_code: code,
    tag_status: "approved",
    created_at: now(),
  }));
}

export async function removeRegistration(registration: Doc) {
  const result = await (await col("program_registrations")).deleteOne({ _id: registration._id });
  if (!result.deletedCount) return;
  await releasePlace(registration.program_id);
  await deleteFiles(registration.photo_url);
}

export const hasRealEmail = (address?: string | null) => Boolean(address) && !address!.endsWith("@walkin.ybfi");
