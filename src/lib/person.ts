/** Age in whole years from a year of birth. Null when it cannot be worked out. */
export function ageFromYear(
  yearOfBirth: number | null | undefined,
  today: Date = new Date(),
): number | null {
  if (!yearOfBirth || yearOfBirth < 1900) return null;
  const age = today.getFullYear() - yearOfBirth;
  return age >= 0 && age <= 130 ? age : null;
}

/**
 * Care stores Indian mobile numbers as +91 followed by ten digits. Accepts
 * what a field worker is likely to type and returns that form, or null.
 */
export function toIndianMobile(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  const local =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

export function parseAge(input: string): number | null {
  if (!/^\d{1,3}$/.test(input.trim())) return null;
  const age = Number(input.trim());
  return age >= 0 && age <= 120 ? age : null;
}

/**
 * PDS sends names and addresses in capitals. Shows them in title case, as
 * people write them. Text that already has lower case is left as typed.
 */
export function displayCase(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text
    .toLowerCase()
    .replace(
      /(^|[\s,(./-])(\p{L})/gu,
      (_, before, letter) => before + letter.toUpperCase(),
    );
}
