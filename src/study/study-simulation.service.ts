import { Inject, Injectable } from '@nestjs/common';
import { SIMULATION_ENGINE, type SimulationEnginePort } from './progress-analytics.port';
@Injectable()
export class StudySimulationService {
  constructor(@Inject(SIMULATION_ENGINE) private readonly engine: SimulationEnginePort) {}
  simulate(body: unknown, asOf?: Date) { return this.engine.simulate(body, asOf); }
}
