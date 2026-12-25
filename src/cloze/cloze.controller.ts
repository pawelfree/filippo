import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { CLOZE_ASSIGNMENT, type ClozeAssignmentPort } from './cloze-assignment.port';
@Controller('api/cloze')
export class ClozeController {
  constructor(@Inject(CLOZE_ASSIGNMENT) private readonly cloze: ClozeAssignmentPort) {}
  @Post('assignments') create(@Body() body: { mode?: unknown }) { return this.cloze.create(body?.mode ?? 'all'); }
  @Get('assignments/active') active() { return this.cloze.active(); }
  @Get('assignments/:id') get(@Param('id') id: string) { return this.cloze.get(id); }
  @Post('assignments/:id/retry-generation') retry(@Param('id') id: string) { return this.cloze.retry(id); }
  @Post('assignments/:id/answers') answer(@Param('id') id: string, @Body() body: { eventId?: unknown; responses?: unknown; rating?: unknown; mistakeCount?: unknown; advance?: unknown; advanceMode?: unknown }) { return this.cloze.answer(id, body); }
  @Get('generation-jobs') jobs() { return this.cloze.generationJobs(); }
  @Post('generation-jobs/scan') scan() { return this.cloze.startBackgroundGeneration(); }
  @Get('background-errors') errors() { return this.cloze.backgroundErrors(); }
  @Post('exercise-usage/reset') resetExerciseUsage() { return this.cloze.resetExerciseUsage(); }
}
