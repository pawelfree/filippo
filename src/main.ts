import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
const { json } = require('express') as { json: (options: { limit: string }) => any };
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { abortOnError: true });
  app.use(['/api/lexical-senses/recognize-photo', '/api/lexical-senses/photo-jobs'], json({ limit: '8mb' }));
  await app.listen(Number(process.env.PORT) || 3000, '0.0.0.0');
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
