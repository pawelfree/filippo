export const EXERCISE_JOB_RUNNER = Symbol('EXERCISE_JOB_RUNNER');
export interface ExerciseJobRunnerPort { runNext(): Promise<void> }
