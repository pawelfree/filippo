CREATE TABLE "TaskOutbox" (
  "id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "stage" TEXT NOT NULL,
  "generation" INTEGER NOT NULL DEFAULT 0,
  "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "leaseToken" TEXT,
  "leaseUntil" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TaskOutbox_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TaskOutbox_kind_jobId_stage_generation_key" ON "TaskOutbox"("kind", "jobId", "stage", "generation");
CREATE INDEX "TaskOutbox_status_availableAt_idx" ON "TaskOutbox"("status", "availableAt");
CREATE INDEX "TaskOutbox_kind_jobId_status_idx" ON "TaskOutbox"("kind", "jobId", "status");
