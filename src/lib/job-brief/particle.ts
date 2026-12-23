// Korean endings that change with the sound of the word before them.

/** 을 after a final consonant, 를 after a vowel. */
export function objectParticle(noun: string): string {
  return finalConsonant(noun) === 0 ? "를" : "을";
}

/** 은 after a final consonant, 는 after a vowel. */
export function topicParticle(noun: string): string {
  return finalConsonant(noun) === 0 ? "는" : "은";
}

/** 이 after a final consonant, 가 after a vowel. */
export function subjectParticle(noun: string): string {
  return finalConsonant(noun) === 0 ? "가" : "이";
}

/** 이에요 after a final consonant, 예요 after a vowel. */
export function isA(noun: string): string {
  return finalConsonant(noun) === 0 ? "예요" : "이에요";
}

/** 으로 after a final consonant, 로 after a vowel or ㄹ. */
export function byParticle(noun: string): string {
  const final = finalConsonant(noun);
  return final === 0 || final === 8 ? "로" : "으로";
}

/** Which final consonant `noun` ends in, 0 for none; null when it does not end in Korean. */
function finalConsonant(noun: string): number | null {
  if (!noun) return null;
  const last = noun.charCodeAt(noun.length - 1);
  return last < 0xac00 || last > 0xd7a3 ? null : (last - 0xac00) % 28;
}
