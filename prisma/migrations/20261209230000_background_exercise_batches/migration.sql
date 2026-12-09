CREATE TABLE "BackgroundExerciseBatch" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "lexicalSenseIdsJson" TEXT NOT NULL,
  "responseId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'running',
  "failuresJson" TEXT NOT NULL DEFAULT '{}',
  "processed" INTEGER NOT NULL DEFAULT 0,
  "total" INTEGER NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "BackgroundExerciseBatch_status_createdAt_idx" ON "BackgroundExerciseBatch"("status", "createdAt");
