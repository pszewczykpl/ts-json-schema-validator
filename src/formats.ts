import { FormatValidator } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const URI_RE = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export const BUILTIN_FORMATS: Record<string, FormatValidator> = {
  email: (v: string) => EMAIL_RE.test(v),
  uuid: (v: string) => UUID_RE.test(v),
  "iso-date": isValidIsoDate,
  uri: (v: string) => URI_RE.test(v)
};
