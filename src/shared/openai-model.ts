import { BadGatewayException } from '@nestjs/common';

export function openAiModel(forExercises = false): string {
  const model = (forExercises && process.env.OPENAI_EXERCISE_MODEL?.trim()) || process.env.OPENAI_MODEL?.trim();
  if (!model) throw new BadGatewayException('Brak konfiguracji OPENAI_MODEL na serwerze.');
  return model;
}
