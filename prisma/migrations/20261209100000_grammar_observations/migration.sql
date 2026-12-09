CREATE TABLE "GrammarObservation" (
  "eventId" TEXT NOT NULL PRIMARY KEY,
  "taxonomyNodeId" TEXT NOT NULL,
  "outcome" TEXT NOT NULL CHECK ("outcome" IN ('correct', 'incorrect')),
  "weight" REAL NOT NULL CHECK ("weight" IN (0.5, 1.0)),
  "mistakeCount" INTEGER NOT NULL CHECK ("mistakeCount" >= 0),
  "observedAt" TEXT NOT NULL
);
CREATE INDEX "GrammarObservation_observedAt_eventId_idx" ON "GrammarObservation"("observedAt", "eventId");
