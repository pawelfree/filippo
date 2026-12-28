import { BadRequestException, Body, Controller, Inject, Post } from '@nestjs/common';
import { FsrsService } from './fsrs.service';
import { FsrsOptimizerService } from './fsrs-optimizer.service';
export { FsrsOptimizerService } from './fsrs-optimizer.service';

@Controller('api/fsrs/optimization')
export class FsrsOptimizerController {
  constructor(@Inject(FsrsOptimizerService) private readonly optimizer: FsrsOptimizerService, @Inject(FsrsService) private readonly fsrs: FsrsService) {}

  @Post('analyze')
  analyze() { return this.optimizer.analyze(); }

  @Post('apply')
  async apply(@Body() body: { revision?: unknown; weights?: unknown }) {
    if (!Number.isSafeInteger(body?.revision) || !Array.isArray(body?.weights)) throw new BadRequestException('Niepoprawna propozycja optymalizacji.');
    const config = await this.fsrs.getConfig();
    return this.fsrs.updateConfig({ ...config.overrides, weights: body.weights }, body.revision as number);
  }
}
