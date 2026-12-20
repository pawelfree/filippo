ALTER TABLE "DailyStudySettings" DROP CONSTRAINT "DailyStudySettings_dailyLimit_check";
UPDATE "DailyStudySettings" SET "dailyLimit" = 50 WHERE "dailyLimit" > 50;
ALTER TABLE "DailyStudySettings" ADD CONSTRAINT "DailyStudySettings_dailyLimit_check" CHECK ("dailyLimit" BETWEEN 1 AND 50);
