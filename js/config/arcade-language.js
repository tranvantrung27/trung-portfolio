export function arcadeText(english, vietnamese) {
  return globalThis.document?.documentElement?.lang === 'vi' ? vietnamese : english;
}
