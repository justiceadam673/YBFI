import "server-only";
import { randomInt } from "node:crypto";

const RANDOM_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const letterOf = (value?: string | null, fallback = "X") => {
  const match = (value || "").trim().match(/[a-zA-Z]/);
  return (match ? match[0] : fallback).toUpperCase();
};

const randomPart = (length = 5) =>
  Array.from({ length }, () => RANDOM_CHARS[randomInt(RANDOM_CHARS.length)]).join("");

/**
 * EMER-<gender initial><first name initial><last name initial><random>
 */
export const generateParticipantCode = (name: string, gender?: string | null) => {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  const first = letterOf(parts[0]);
  const last = letterOf(parts.length > 1 ? parts[parts.length - 1] : parts[0]);
  return `EMER-${letterOf(gender)}${first}${last}${randomPart()}`;
};
