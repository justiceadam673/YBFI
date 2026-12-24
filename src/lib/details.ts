import { z } from "zod";
import { toPhone } from "@/lib/contacts";

/** The details every member fills in before they can use the members' pages (/details). */
export interface Details {
  full_name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  country: string;
  gender: "male" | "female";
  birth_day: number;
  birth_month: number;
  church: string | null;
  emergency_name: string | null;
  emergency_phone: string | null;
}

export const DETAIL_KEYS = [
  "full_name", "phone", "street", "city", "state", "country", "gender", "birth_day", "birth_month", "church", "emergency_name", "emergency_phone",
] as const satisfies readonly (keyof Details)[];

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 29 February counts, because the year isn't asked for. */
export const daysIn = (month: number) => (month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31);

const needed = (what: string, max: number) => z.string(`Please enter ${what}`).trim().min(1, `Please enter ${what}`).max(max, `Please shorten ${what}`);
const optional = (max: number) => z.string().trim().max(max).nullish().transform((value) => value || null);
const PHONE_HELP = "Please enter a full phone number, such as 0803 000 0000, or +44 and the rest for another country";

export const detailsSchema = z
  .object({
    full_name: needed("your full name", 200),
    phone: needed("your phone number", 40).refine((value) => toPhone(value) !== null, PHONE_HELP),
    street: needed("your street address", 200),
    city: needed("your city or town", 100),
    state: needed("your state", 100),
    country: needed("your country", 100),
    gender: z.enum(["male", "female"], "Please choose your gender"),
    birth_day: z.number("Please choose the day of your birthday").int().min(1).max(31),
    birth_month: z.number("Please choose the month of your birthday").int().min(1).max(12),
    church: optional(200),
    emergency_name: optional(200),
    emergency_phone: optional(40).refine((value) => value === null || toPhone(value) !== null, PHONE_HELP),
  })
  .refine((value) => value.birth_day <= daysIn(value.birth_month), "This month doesn't have that many days")
  .refine((value) => Boolean(value.emergency_name) === Boolean(value.emergency_phone), "Please give both the name and the phone number of your emergency contact, or leave both empty");

export const birthday = (day?: number | null, month?: number | null) => (day && month ? `${day} ${MONTHS[month - 1]}` : null);

export const addressOf = (person: Partial<Record<"street" | "city" | "state" | "country", string | null>>) =>
  [person.street, person.city, person.state, person.country].filter(Boolean).join(", ") || null;
