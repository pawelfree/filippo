import type { NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureBodyParsing } from './shared/body-parsing';

export async function createApp(options: NestApplicationOptions = {}) {
  const app = await NestFactory.create(AppModule, { abortOnError: true, ...options });
  configureBodyParsing(app);
  return app;
}
