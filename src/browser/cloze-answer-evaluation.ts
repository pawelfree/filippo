function normalizeApostrophes(value: string): string { return value.replace(/[‘’ʼ＇]/gu, "'"); }
function gapIds(exercise: any): string[] { return exercise.prompt.filter((p: any) => p.gap_id).map((p: any) => p.gap_id); }
function keys(exercise: any): any[] { return Object.values(exercise.answer_keys || {}); }
function redAt(exercise: any, values: Record<string, string>): number {
  const ids = gapIds(exercise); let candidates = keys(exercise); let index = 0;
  for (const id of ids) {
    let prefix = '';
    for (const char of Array.from(values[id] || '')) {
      prefix += char;
      candidates = candidates.filter((key: any) => normalizeApostrophes(key.fragments[id] || '').startsWith(normalizeApostrophes(prefix)));
      if (!candidates.length) return index;
      index++;
    }
    if (ids.slice(ids.indexOf(id) + 1).some((next) => !!values[next])) candidates = candidates.filter((key: any) => normalizeApostrophes(key.fragments[id] || '') === normalizeApostrophes(values[id] || ''));
  }
  return -1;
}
function isIncomplete(exercise: any, values: Record<string, string>): boolean {
  const chosen = keys(exercise)[0];
  return !!chosen && gapIds(exercise).some((id) => Array.from((values[id] || '').trim()).length < Array.from(chosen.fragments[id] || '').length);
}
function resultFor(exercise: any, values: Record<string, string>, mistakes: number) {
  const ids = gapIds(exercise), chosen = keys(exercise)[0];
  const correct = !!chosen && ids.every((id) => normalizeApostrophes((values[id] || '').trim()) === normalizeApostrophes(chosen.fragments[id] || ''));
  const sentence = exercise.prompt.map((p: any) => p.text ?? chosen?.fragments[p.gap_id] ?? '').join('');
  return { correct, sentence, rating: correct ? (mistakes === 0 ? 4 : mistakes === 1 ? 3 : 2) : 1 };
}
