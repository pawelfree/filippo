import { BadRequestException, Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { BackgroundTaskWorker } from './worker.service';

@Controller('internal/tasks')
export class BackgroundTaskController {
  constructor(@Inject(BackgroundTaskWorker) private readonly worker: BackgroundTaskWorker) {}
  @Post('execute') @HttpCode(204)
  async execute(@Body() body: { outboxId?: unknown }) {
    if (typeof body?.outboxId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(body.outboxId)) throw new BadRequestException('Niepoprawne zadanie.');
    await this.worker.execute(body.outboxId);
  }
  @Post('reconcile') @HttpCode(204)
  async reconcile() { await this.worker.reconcile(); }
}
