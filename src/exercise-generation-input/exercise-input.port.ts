export interface ExerciseSenseInput {
  id: string;
  lexical_item_it: string;
  part_of_speech: string;
  definition_it: string;
  definition_pl: string;
  usage: {
    register: string;
    patterns_it: string[];
    collocations_it: string[];
    constraints_pl: string[];
  };
  examples_it?: string[];
}

export interface ExerciseGenerationInput {
  lexical_senses: ExerciseSenseInput[];
}

export const EXERCISE_INPUT = Symbol('EXERCISE_INPUT');
export interface ExerciseInputPort { prepare(ids: unknown): Promise<ExerciseGenerationInput> }
