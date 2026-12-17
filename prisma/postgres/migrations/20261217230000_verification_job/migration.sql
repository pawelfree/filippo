CREATE TABLE "VerificationJob" (
  "id" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "leaseToken" TEXT,
  "leaseUntil" TIMESTAMP(3),
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "VerificationJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VerificationJob_status_createdAt_idx" ON "VerificationJob"("status", "createdAt");
CREATE UNIQUE INDEX "VerificationJob_single_active" ON "VerificationJob" ((1)) WHERE "status" IN ('queued', 'running', 'stopping');
