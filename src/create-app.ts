import type { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureBodyParsing } from './shared/body-parsing';
import { taskSettings } from './background-tasks/task-settings';

export async function createApp(options: NestApplicationOptions = {}) {
  taskSettings();
  const app = await NestFactory.create(AppModule, { abortOnError: true, ...options });
  configureBodyParsing(app);
  return app;
}
