import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ExerciseVerificationService } from './exercise-verification.service';

@Controller('api/administration/verifications')
export class ExerciseVerificationController {
  constructor(@Inject(ExerciseVerificationService) private readonly verification: ExerciseVerificationService) {}
  @Get('exercise-coverage') coverage() { return this.verification.coverage(); }
  @Get('exercise-quality') qualityInventory() { return this.verification.qualityInventory(); }
  @Post('exercise-quality') qualityBatch(@Body() body: { ids?: unknown }) { return this.verification.qualityBatch(body?.ids); }
  @Post('exercise-quality/clear-repaired') clearRepaired(@Body() body: { items?: unknown }) { return this.verification.clearRepaired(body?.items); }
  @Post('exercise-quality/:id/accept') accept(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.verification.accept(id, body?.hash); }
  @Post('exercise-quality/:id/repair') repair(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.verification.repair(id, body?.hash); }
  @Post('exercise-quality/:id/delete') remove(@Param('id') id: string, @Body() body: { hash?: unknown }) { return this.verification.remove(id, body?.hash); }
}
