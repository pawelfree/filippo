-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "LexicalSense" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'it',
    "lexicalItem" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "detailsJson" TEXT,
    "identityKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LexicalSense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClozeExercise" (
    "id" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "batch" INTEGER NOT NULL DEFAULT 1,
    "contentJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClozeExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClozeExerciseUsage" (
    "exerciseId" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClozeExerciseUsage_pkey" PRIMARY KEY ("exerciseId")
);

-- CreateTable
CREATE TABLE "ClozeAssignment" (
    "id" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "exerciseId" TEXT,
    "kind" TEXT NOT NULL,
    "reviewSnapshotJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'preparing',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClozeAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseGenerationJob" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT,
    "lexicalSenseIdsJson" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "failuresJson" TEXT NOT NULL DEFAULT '{}',
    "processed" INTEGER DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExerciseGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackgroundExerciseBatch" (
    "id" TEXT NOT NULL,
    "lexicalSenseIdsJson" TEXT NOT NULL,
    "responseId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'running',
    "failuresJson" TEXT NOT NULL DEFAULT '{}',
    "processed" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackgroundExerciseBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClozeAttempt" (
    "eventId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "responseJson" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "rating" INTEGER NOT NULL,
    "mistakeCount" INTEGER,
    "reviewedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClozeAttempt_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "GeneratedTask" (
    "id" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "contentJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GeneratedTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FsrsState" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "stability" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "difficulty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL DEFAULT 'new',
    "reps" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "lastReviewAt" TIMESTAMP(3),
    "schedulerData" TEXT,
    "configRevision" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FsrsState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FsrsReview" (
    "reviewEventId" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL,
    "revlogJson" TEXT NOT NULL,
    "cardJson" TEXT NOT NULL,
    "configRevision" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FsrsReview_pkey" PRIMARY KEY ("reviewEventId")
);

-- CreateTable
CREATE TABLE "StudyAttempt" (
    "eventId" TEXT NOT NULL,
    "lexicalSenseId" TEXT NOT NULL,
    "presentationToken" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL,
    "dayKey" TEXT NOT NULL,
    "fsrsReviewEventId" TEXT,

    CONSTRAINT "StudyAttempt_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "FsrsConfigRevision" (
    "revision" INTEGER NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "overridesJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FsrsConfigRevision_pkey" PRIMARY KEY ("revision")
);

-- CreateTable
CREATE TABLE "GrammarObservation" (
    "eventId" TEXT NOT NULL,
    "taxonomyNodeId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "mistakeCount" INTEGER NOT NULL,
    "observedAt" TEXT NOT NULL,

    CONSTRAINT "GrammarObservation_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseJson" TEXT,
    "fsrsBeforeJson" TEXT,
    "fsrsAfterJson" TEXT,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpenAiGenerationResult" (
    "id" TEXT NOT NULL,
    "resultJson" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "validationJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenAiGenerationResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LexicalSenseGenerationJob" (
    "id" TEXT NOT NULL,
    "retryOfId" TEXT,
    "status" TEXT NOT NULL,
    "itemsJson" TEXT NOT NULL,
    "resultJson" TEXT,
    "validationJson" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "LexicalSenseGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LexicalSenseGenerationProposal" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "senseJson" TEXT NOT NULL,
    "validationWarningsJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LexicalSenseGenerationProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RejectedLexicalSenseProposal" (
    "id" TEXT NOT NULL,
    "sourceProposalId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "senseJson" TEXT NOT NULL,
    "validationWarningsJson" TEXT,
    "rejectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RejectedLexicalSenseProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LexicalSense_identityKey_key" ON "LexicalSense"("identityKey");

-- CreateIndex
CREATE INDEX "LexicalSense_lexicalItem_idx" ON "LexicalSense"("lexicalItem");

-- CreateIndex
CREATE UNIQUE INDEX "ClozeExercise_lexicalSenseId_batch_position_key" ON "ClozeExercise"("lexicalSenseId", "batch", "position");

-- CreateIndex
CREATE INDEX "ClozeAssignment_status_createdAt_idx" ON "ClozeAssignment"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseGenerationJob_assignmentId_key" ON "ExerciseGenerationJob"("assignmentId");

-- CreateIndex
CREATE INDEX "ExerciseGenerationJob_status_createdAt_idx" ON "ExerciseGenerationJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BackgroundExerciseBatch_status_createdAt_idx" ON "BackgroundExerciseBatch"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClozeAttempt_assignmentId_key" ON "ClozeAttempt"("assignmentId");

-- CreateIndex
CREATE INDEX "ClozeAttempt_lexicalSenseId_reviewedAt_idx" ON "ClozeAttempt"("lexicalSenseId", "reviewedAt");

-- CreateIndex
CREATE INDEX "GeneratedTask_lexicalSenseId_createdAt_idx" ON "GeneratedTask"("lexicalSenseId", "createdAt");

-- CreateIndex
CREATE INDEX "FsrsState_learnerId_dueAt_idx" ON "FsrsState"("learnerId", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "FsrsState_learnerId_lexicalSenseId_key" ON "FsrsState"("learnerId", "lexicalSenseId");

-- CreateIndex
CREATE INDEX "FsrsReview_lexicalSenseId_reviewedAt_idx" ON "FsrsReview"("lexicalSenseId", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudyAttempt_fsrsReviewEventId_key" ON "StudyAttempt"("fsrsReviewEventId");

-- CreateIndex
CREATE INDEX "StudyAttempt_dayKey_lexicalSenseId_reviewedAt_idx" ON "StudyAttempt"("dayKey", "lexicalSenseId", "reviewedAt");

-- CreateIndex
CREATE INDEX "GrammarObservation_observedAt_eventId_idx" ON "GrammarObservation"("observedAt", "eventId");

-- CreateIndex
CREATE INDEX "Review_learnerId_reviewedAt_idx" ON "Review"("learnerId", "reviewedAt");

-- CreateIndex
CREATE INDEX "Review_taskId_reviewedAt_idx" ON "Review"("taskId", "reviewedAt");

-- CreateIndex
CREATE INDEX "OpenAiGenerationResult_createdAt_idx" ON "OpenAiGenerationResult"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LexicalSenseGenerationJob_retryOfId_key" ON "LexicalSenseGenerationJob"("retryOfId");

-- CreateIndex
CREATE INDEX "LexicalSenseGenerationJob_status_createdAt_idx" ON "LexicalSenseGenerationJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "LexicalSenseGenerationProposal_jobId_idx" ON "LexicalSenseGenerationProposal"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "RejectedLexicalSenseProposal_sourceProposalId_key" ON "RejectedLexicalSenseProposal"("sourceProposalId");

-- CreateIndex
CREATE INDEX "RejectedLexicalSenseProposal_jobId_idx" ON "RejectedLexicalSenseProposal"("jobId");

-- AddForeignKey
ALTER TABLE "ClozeExercise" ADD CONSTRAINT "ClozeExercise_lexicalSenseId_fkey" FOREIGN KEY ("lexicalSenseId") REFERENCES "LexicalSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClozeExerciseUsage" ADD CONSTRAINT "ClozeExerciseUsage_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ClozeExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseGenerationJob" ADD CONSTRAINT "ExerciseGenerationJob_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ClozeAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClozeAttempt" ADD CONSTRAINT "ClozeAttempt_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ClozeAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClozeAttempt" ADD CONSTRAINT "ClozeAttempt_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "ClozeExercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedTask" ADD CONSTRAINT "GeneratedTask_lexicalSenseId_fkey" FOREIGN KEY ("lexicalSenseId") REFERENCES "LexicalSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FsrsState" ADD CONSTRAINT "FsrsState_lexicalSenseId_fkey" FOREIGN KEY ("lexicalSenseId") REFERENCES "LexicalSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FsrsReview" ADD CONSTRAINT "FsrsReview_lexicalSenseId_fkey" FOREIGN KEY ("lexicalSenseId") REFERENCES "LexicalSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyAttempt" ADD CONSTRAINT "StudyAttempt_lexicalSenseId_fkey" FOREIGN KEY ("lexicalSenseId") REFERENCES "LexicalSense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyAttempt" ADD CONSTRAINT "StudyAttempt_fsrsReviewEventId_fkey" FOREIGN KEY ("fsrsReviewEventId") REFERENCES "FsrsReview"("reviewEventId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "GeneratedTask"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalSenseGenerationProposal" ADD CONSTRAINT "LexicalSenseGenerationProposal_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "LexicalSenseGenerationJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RejectedLexicalSenseProposal" ADD CONSTRAINT "RejectedLexicalSenseProposal_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "LexicalSenseGenerationJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
