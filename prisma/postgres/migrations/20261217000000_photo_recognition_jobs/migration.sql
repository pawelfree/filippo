CREATE TABLE "PhotoRecognitionJob" (
  "id" TEXT NOT NULL,
  "responseId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "resultJson" TEXT,
  "errorMessage" TEXT,
  "leaseToken" TEXT,
  "leaseUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "PhotoRecognitionJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PhotoRecognitionJob_status_createdAt_idx" ON "PhotoRecognitionJob"("status", "createdAt");
