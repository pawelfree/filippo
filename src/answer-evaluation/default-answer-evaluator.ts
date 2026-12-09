import { Injectable } from '@nestjs/common';
import { evaluateAnswer } from './answer-evaluation';
import type { AnswerExercise, AnswerEvaluatorPort } from './answer-evaluator.port';
@Injectable()
export class DefaultAnswerEvaluator implements AnswerEvaluatorPort {
  evaluate(exercise: AnswerExercise, responses: Record<string, string>) { return evaluateAnswer(exercise, responses); }
}
