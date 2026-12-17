ALTER TABLE "LexicalSenseGenerationJob" ADD COLUMN "responseId" TEXT,
ADD COLUMN "leaseToken" TEXT,
ADD COLUMN "leaseUntil" TIMESTAMP(3);
