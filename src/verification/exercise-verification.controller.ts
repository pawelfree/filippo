import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ExerciseVerificationService } from './exercise-verification.service';
import { VerificationJobService } from './verification-job.service';

@Controller('api/administration/verifications')
export class ExerciseVerificationController {
  constructor(@Inject(ExerciseVerificationService) private readonly verification: ExerciseVerificationService, @Inject(VerificationJobService) private readonly jobs: VerificationJobService) {}
  @Get('exercise-quality/job') async currentJob() { return await this.jobs.current() ?? { status: 'idle' }; }
  @Get('exercise-quality/jobs') history() { return this.jobs.history(); }
  @Post('exercise-quality/job/start') startJob() { return this.jobs.start(); }
  @Post('exercise-quality/job/stop') async stopJob() { return await this.jobs.stop() ?? { status: 'idle' }; }
  @Get('exercise-coverage') coverage() { return this.verification.coverage(); }
  @Get('exercise-quality') qualityInventory() { return this.verification.qualityInventory(); }
  @Post('exercise-quality') qualityBatch(@Body() body: { ids?: unknown }) { return this.jobs.start({ kind: 'review', ids: body?.ids }); }
  @Post('exercise-quality/clear-repaired') clearRepaired(@Body() body: { items?: unknown }) { return this.verification.clearRepaired(body?.items); }
  @Post('exercise-quality/:id/accept') accept(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.verification.accept(id, body?.hash); }
  @Post('exercise-quality/:id/repair') repair(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.jobs.start({ kind: 'repair', id, hash: body?.hash }); }
  @Post('exercise-quality/:id/delete') remove(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.verification.remove(id, body?.hash); }
}
