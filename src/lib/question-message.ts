/** `questions` as a message to whoever put up `posting`. */
export function writeQuestions(posting: string, questions: readonly string[]): string {
  return [
    `안녕하세요. ${posting} 보고 문의드립니다.`,
    "",
    ...questions.map((question, index) => `${index + 1}. ${question}`),
    "",
    "답변 주시면 감사하겠습니다.",
  ].join("\n");
}
