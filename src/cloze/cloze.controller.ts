import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { CLOZE_SESSION, type ClozeSessionPort } from './cloze-session.port';

@Controller('api/cloze')
export class ClozeController {
  constructor(@Inject(CLOZE_SESSION) private readonly cloze: ClozeSessionPort) {}

  @Post('sessions') create(@Body() body: { count?: unknown; mode?: unknown }) { return this.cloze.createSession(body?.count, body?.mode ?? 'all'); }
  @Get('sessions') sessions() { return this.cloze.listSessions(); }
  @Get('active-session') activeSession() { return this.cloze.activeSession(); }
  @Get('sessions/:id') session(@Param('id') id: string) { return this.cloze.session(id); }
  @Post('sessions/:id/retry-generation') retryGeneration(@Param('id') id: string) { return this.cloze.retryMissing(id); }
  @Post('sessions/:id/answers') answer(@Param('id') id: string, @Body() body: { eventId?: unknown; position?: unknown; responses?: unknown; rating?: unknown; mistakeCount?: unknown }) { return this.cloze.answer(id, body); }
  @Post('exercise-usage/reset') resetExerciseUsage() { return this.cloze.resetExerciseUsage(); }
}
