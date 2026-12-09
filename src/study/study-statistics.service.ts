import { Inject, Injectable } from '@nestjs/common';
import { STATISTICS_ENGINE, type StatisticsEnginePort } from './progress-analytics.port';
@Injectable()
export class StudyStatisticsService {
  constructor(@Inject(STATISTICS_ENGINE) private readonly engine: StatisticsEnginePort) {}
  overview(history?: string, asOf?: Date, schedule?: string) { return this.engine.overview(history, asOf, schedule); }
  memory(asOf?: Date) { return this.engine.memory(asOf); }
}
