/**
 * `address` without its postal code and the marks a form leaves around parts that
 * were not filled in: "(12345)  듀잇로 33, . (듀잇동)" is "듀잇로 33 (듀잇동)".
 */
export function tidyAddress(address: string): string {
  return address
    .replace(/\s+/g, " ")
    .replace(/^ ?(?:\( ?\d{5} ?\)|\d{5}(?!\d)) ?/, "")
    // "듀잇로 20-0" is number 20.
    .replace(/(?<=\d)-0(?!\d)/g, "")
    .replace(/,[ ,]*, ?/g, ", ")
    .replace(/(?<![ ,.-])[ ,.-]+(?=\((?!주\)))/g, " ")
    .replace(/(?<![ ,.-])[ ,.-]+$/, "")
    .trim();
}

// "송산로939번길 79" goes on after its first number, and the "-0" some addresses
// end in is no part of them.
const STREET = /^.*?[가-힣\d](?:로|길)\s*\d+(?:-[1-9]\d*)?(?![\d가-힣])/;

/** `address` up to its building number; map searches trip over floors and room numbers. */
export function streetAddress(address: string): string {
  return STREET.exec(address)?.[0].replace(/\s+/g, " ") ?? address;
}
