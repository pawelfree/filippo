---
name: generate-lexical-exercises
description: Generate Italian open-cloze exercises for stored LexicalSense meanings using a learner competence profile and grammar taxonomy. Use for personalized exercise generation; exclude creating lexical meanings.
---

# Generate Italian lexical exercises

Create one batch result for the supplied stored meaning or meanings.

1. Read [generation_rules.md](references/generation_rules.md) and follow it. Validate each supplied meaning against [lexical_sense_input.schema.json](references/lexical_sense_input.schema.json). When given a full stored `LexicalSense`, first project it to that smaller input; its database `id` must be retained.
2. Validate the supplied profile and taxonomy against [profile.schema.json](references/profile.schema.json) and [taxonomy.schema.json](references/taxonomy.schema.json). Check their version and taxonomy hash as required by the rules. Report invalid or incompatible input before generating exercises.
3. Plan four exercise slots per meaning across the whole batch. Use the profile and taxonomy to vary the grammar of the whole sentence, including feasible tenses, moods and constructions, even when the primary gap target repeats. Prefer distinct, natural grammar targets and varied relative difficulty based on the profile. Grammar appearing only in the context is not itself evidence of mastery. When the answer tests vocabulary rather than a directly supported grammar decision, create a vocabulary-only exercise with `primary_grammar_target: null` and no grammar observations. A word's being abstract, usually uncountable or invariable does not by itself establish that no valid task exists. Do not invent grammar evidence for a vocabulary-only answer. Each exercise must include `sentence_pl`: a natural, complete Polish equivalent of the entire Italian sentence or dialogue after filling its gaps. Reconstruct each completed Italian sentence across every gap and check grammar, obligatory preposition–article contractions and agreement with the complete Polish translation, including agents and objects; a standalone meaning clue does not satisfy this requirement. Generate and check at most three candidates per slot, counting revisions and changed targets against the same limit. Keep valid exercises; report each unfilled slot with its attempt count and reason.
4. Return `results` as defined by [generation_result.schema.json](references/generation_result.schema.json), or the caller's explicit transport schema when provided. Validate each exercise and batch: every input ID appears exactly once, positions 1–4 appear once per meaning, exercise IDs are unique, and each exercise's `lexical_sense_id` matches its parent. Omit empty text parts. Return partial results explicitly when needed.

Return only the batch JSON object for valid input. Write files only when the caller requests a location.
