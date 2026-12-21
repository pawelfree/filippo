import { Body, Controller, Get, Inject, Post, Put } from '@nestjs/common';
import { STUDY_QUEUE, type StudyQueuePort } from './study-queue.port';

@Controller('api/study')
export class StudyController {
  constructor(@Inject(STUDY_QUEUE) private readonly study: StudyQueuePort) {}

  @Get('overview') overview() { return this.study.clozeOverview(); }
  @Post('daily-goal/claim') claimDailyGoal(@Body() body: { eventId?: unknown }) { return this.study.claimDailyGoal(body?.eventId); }
  @Get('daily-settings') dailySettings() { return this.study.dailySettings(); }
  @Put('daily-settings') setDailySettings(@Body() body: { dailyLimit?: unknown }) { return this.study.setDailyLimit(body?.dailyLimit); }
  @Get('next') next() { return this.study.next(); }
  @Post('attempts') record(@Body() body: { eventId?: unknown; lexicalSenseId?: unknown; presentationToken?: unknown; rating?: unknown }) { return this.study.record(body); }
  @Post('reset') reset() { return this.study.reset(); }
}
