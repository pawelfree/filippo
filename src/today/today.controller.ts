import { Controller, Get, Inject } from '@nestjs/common';
import { TodayService } from './today.service';

@Controller('api/today')
export class TodayController {
  constructor(@Inject(TodayService) private readonly today: TodayService) {}
  @Get() getToday() { return this.today.getToday(); }
}
