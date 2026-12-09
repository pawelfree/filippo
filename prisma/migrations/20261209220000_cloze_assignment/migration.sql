PRAGMA foreign_keys=OFF;
CREATE TABLE "ClozeAssignment" (
  "id" TEXT NOT NULL PRIMARY KEY, "lexicalSenseId" TEXT NOT NULL, "exerciseId" TEXT,
  "kind" TEXT NOT NULL, "reviewSnapshotJson" TEXT NOT NULL DEFAULT '[]',
  "status" TEXT NOT NULL DEFAULT 'preparing', "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "ClozeAssignment_status_createdAt_idx" ON "ClozeAssignment"("status", "createdAt");
CREATE TABLE "ExerciseGenerationJob" (
  "id" TEXT NOT NULL PRIMARY KEY, "assignmentId" TEXT, "lexicalSenseIdsJson" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued', "failuresJson" TEXT NOT NULL DEFAULT '{}', "processed" INTEGER DEFAULT 0,
  "total" INTEGER NOT NULL DEFAULT 1, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ExerciseGenerationJob_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ClozeAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ExerciseGenerationJob_assignmentId_key" ON "ExerciseGenerationJob"("assignmentId");
CREATE INDEX "ExerciseGenerationJob_status_createdAt_idx" ON "ExerciseGenerationJob"("status", "createdAt");
INSERT INTO "ClozeAssignment" ("id", "lexicalSenseId", "exerciseId", "kind", "status", "createdAt", "updatedAt")
SELECT 'historical:' || a."eventId", a."lexicalSenseId", a."exerciseId", COALESCE(sa."kind", 'due'), 'answered', a."reviewedAt", a."reviewedAt"
FROM "ClozeAttempt" a LEFT JOIN "StudyAttempt" sa ON sa."eventId" = a."eventId";
INSERT INTO "ExerciseGenerationJob" ("id", "lexicalSenseIdsJson", "status", "failuresJson", "processed", "total", "createdAt", "updatedAt")
SELECT s."id", s."selectedIdsJson", CASE WHEN s."status" IN ('running','queued') THEN 'failed' ELSE s."status" END,
  s."failuresJson", s."generationProcessed", s."generationTotal", s."createdAt", s."updatedAt"
FROM "ClozeSession" s WHERE s."generationRequested" = true;
CREATE TABLE "new_ClozeAttempt" (
  "eventId" TEXT NOT NULL PRIMARY KEY, "assignmentId" TEXT NOT NULL, "lexicalSenseId" TEXT NOT NULL,
  "exerciseId" TEXT NOT NULL, "responseJson" TEXT NOT NULL, "correct" BOOLEAN NOT NULL,
  "rating" INTEGER NOT NULL, "mistakeCount" INTEGER, "reviewedAt" DATETIME NOT NULL,
  CONSTRAINT "ClozeAttempt_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ClozeAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ClozeAttempt_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ClozeExercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ClozeAttempt" SELECT "eventId", 'historical:' || "eventId", "lexicalSenseId", "exerciseId", "responseJson", "correct", "rating", NULL, "reviewedAt" FROM "ClozeAttempt";
DROP TABLE "ClozeAttempt";
ALTER TABLE "new_ClozeAttempt" RENAME TO "ClozeAttempt";
CREATE UNIQUE INDEX "ClozeAttempt_assignmentId_key" ON "ClozeAttempt"("assignmentId");
CREATE INDEX "ClozeAttempt_lexicalSenseId_reviewedAt_idx" ON "ClozeAttempt"("lexicalSenseId", "reviewedAt");
DROP TABLE "ClozeSession";
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
