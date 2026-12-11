import type { Exercise, Part } from './exercise.types';

/** Preserve the complete answer and visible separators while making each gap one word. */
export function splitMultiwordGaps(exercise: Exercise): Exercise {
  if (!Array.isArray(exercise.gaps) || !Array.isArray(exercise.prompt) || !exercise.answer_keys || Object.keys(exercise.answer_keys).length !== 1) return exercise;
  if (exercise.prompt.some((part) => !part || typeof part !== 'object')) return exercise;
  const key = Object.keys(exercise.answer_keys)[0];
  const fragments = exercise.answer_keys[key]?.fragments;
  if (!fragments || new Set(exercise.gaps).size !== exercise.gaps.length || Object.keys(fragments).length !== exercise.gaps.length) return exercise;
  const occurrences = exercise.prompt.filter((part): part is { gap_id: string } => !!part && 'gap_id' in part).map((part) => part.gap_id);
  if (occurrences.length !== exercise.gaps.length || new Set(occurrences).size !== occurrences.length || occurrences.some((id) => !exercise.gaps.includes(id)) || exercise.gaps.some((id) => typeof fragments[id] !== 'string')) return exercise;
  const ids = new Set(exercise.gaps), expanded = new Map<string, { ids: string[]; words: string[]; spaces: string[] }>();
  for (const id of exercise.gaps) {
    const value = fragments[id];
    if (!/^\S+(?: +\S+)+$/u.test(value)) continue;
    const words = value.split(/ +/), spaces = value.match(/ +/g) || [], names = [id];
    for (let index = 1; index < words.length; index++) {
      let candidate = `${id}_${index + 1}`;
      while (ids.has(candidate)) candidate += '_';
      ids.add(candidate); names.push(candidate);
    }
    expanded.set(id, { ids: names, words, spaces });
  }
  if (!expanded.size) return exercise;
  const prompt: Part[] = [];
  for (const part of exercise.prompt) {
    if (!('gap_id' in part) || !expanded.has(part.gap_id)) { prompt.push(part); continue; }
    const item = expanded.get(part.gap_id)!;
    item.ids.forEach((id, index) => { if (index) prompt.push({ text: item.spaces[index - 1] }); prompt.push({ gap_id: id }); });
  }
  const values: Record<string, string> = Object.create(null);
  const gaps: string[] = [];
  for (const id of exercise.gaps) {
    const item = expanded.get(id);
    if (!item) { gaps.push(id); values[id] = fragments[id]; continue; }
    item.ids.forEach((newId, index) => { gaps.push(newId); values[newId] = item.words[index]; });
  }
  return { ...exercise, prompt, gaps, answer_keys: { [key]: { fragments: values } } };
}
