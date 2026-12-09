import { Body, Controller, Get, Inject, Put } from '@nestjs/common';
import { DefaultScheduler } from 'ts-fsrs';
import { FsrsService } from './fsrs.service';

@Controller('api/fsrs/config')
export class FsrsConfigController {
  constructor(@Inject(FsrsService) private readonly fsrs: FsrsService) {}

  @Get()
  async get() {
    const saved = await this.fsrs.getConfig();
    const scheduler = await DefaultScheduler({ version: 'FSRS-7', ...saved.overrides });
    return { ...saved, effective: scheduler.config };
  }

  @Put()
  async update(@Body() body: { overrides?: unknown }) {
    await this.fsrs.updateConfig(body?.overrides);
    return this.get();
  }
}
