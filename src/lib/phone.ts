/** A number as it was typed, without the zeros that stand for no area code: "0000-1544-0000". */
export function phoneText(raw: string): string | null {
  const text = raw.replace(/\s+/g, " ").trim().replace(/^0000-(?=\d)/, "");
  return /\d/.test(text) ? text : null;
}

/** The digits a dialer takes, or null when it is no number. */
export function dialable(phone: string): string | null {
  const number = phone.replace(/[^0-9+]/g, "");
  const digits = number.replaceAll("+", "");
  if (digits.length < 7 || digits.length > 15 || number.lastIndexOf("+") > 0) return null;
  return number;
}

/**
 * Whether it is a local number without its area code, which a mobile phone cannot
 * reach. "1544-0000" needs none.
 */
export function lacksAreaCode(phone: string): boolean {
  return /^(?!0|1[568])\d{7,8}$/.test(phone.replace(/[^0-9+]/g, ""));
}

// "010-0000-0000", "010 - 0000 – 0000", "01000000000", "+82 10-0000-0000". This runs in
// browsers too old to look behind, so what stands before the number is matched with it.
const MOBILE_NUMBER = /(^|\D)(?:01[016-9]|\+?82[-.\s)]{0,3}0?1[016-9])[-–—.\s)]{0,3}\d{3,4}[-–—.\s]{0,3}\d{4}(?!\d)/g;

/** `text` without the mobile numbers in it, which belong to a person and not to a place. */
export function hideMobileNumbers(text: string): string {
  return text.replace(MOBILE_NUMBER, "$1[휴대전화]");
}
