import type { INestApplication } from '@nestjs/common';
const { json } = require('express') as { json: (options?: { limit: string }) => any };

export function configureBodyParsing(app: INestApplication): void {
  app.use(['/api/lexical-senses/recognize-photo', '/api/lexical-senses/photo-jobs'], json({ limit: '8mb' }));
  app.use(json());
}
