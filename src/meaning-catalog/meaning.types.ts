export interface SenseRecord {
  schema_version: string;
  lexical_item_it: string;
  language: string;
  part_of_speech: string;
  definition_it: string;
  definition_pl: string;
  glosses_pl: string[];
  usage: { register: string; patterns_it: string[]; collocations_it: string[]; constraints_pl: string[] };
  examples: Array<{ sentence_it: string; translation_pl: string; origin: string; evidence_id?: string }>;
  evidence: Record<string, { source_type: string; locator: string; supports: string[] }>;
}

export interface BatchResult {
  lexical_senses: SenseRecord[];
  deferred: Array<{ input_form_it: string; reason_code: string; needed_evidence_or_decision: string }>;
  coverage: Array<Record<string, unknown>>;
}

