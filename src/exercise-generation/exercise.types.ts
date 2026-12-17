export type Part = { text: string } | { gap_id: string };
export type Exercise = {
  exercise_id: string; lexical_sense_id: string; task_type: 'fill_blank';
  prompt: Part[]; sentence_pl: string; hints: string[]; intent: string; difficulty: string;
  gaps: string[]; answer_keys: Record<string, { fragments: Record<string, string> }>;
  success_checks_by_answer_key: Record<string, Array<{ taxonomy_node_id: string; evidence_class: string }>>;
  primary_grammar_target: { taxonomy_node_id: string } | null;
};
export type Slot = { position: number; exercise?: Exercise; failure?: { attempts: number; reason: string } };
export type GenerationResult = { results: Array<{ lexical_sense_id: string; slots: Slot[] }> };

