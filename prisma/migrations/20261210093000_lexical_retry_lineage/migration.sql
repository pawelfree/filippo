-- Each retry refers to the precise failed job it replaces; independent jobs remain independent.
ALTER TABLE "LexicalSenseGenerationJob" ADD COLUMN "retryOfId" TEXT;
CREATE UNIQUE INDEX "LexicalSenseGenerationJob_retryOfId_key" ON "LexicalSenseGenerationJob"("retryOfId");
