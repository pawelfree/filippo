CREATE TABLE "ExerciseVerification" (
  "exerciseId" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "explanation" TEXT NOT NULL DEFAULT '',
  "repairAttempts" INTEGER NOT NULL DEFAULT 0,
  "previousContentJson" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExerciseVerification_pkey" PRIMARY KEY ("exerciseId"),
  CONSTRAINT "ExerciseVerification_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ClozeExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "ClozeAttempt" DROP CONSTRAINT "ClozeAttempt_exerciseId_fkey";
ALTER TABLE "ClozeAttempt" ALTER COLUMN "exerciseId" DROP NOT NULL;
ALTER TABLE "ClozeAttempt" ADD COLUMN "deletedExerciseId" TEXT, ADD COLUMN "deletedExerciseContentJson" TEXT;
ALTER TABLE "ClozeAttempt" ADD CONSTRAINT "ClozeAttempt_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ClozeExercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
