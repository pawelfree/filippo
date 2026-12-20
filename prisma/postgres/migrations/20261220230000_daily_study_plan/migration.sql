CREATE TABLE "DailyStudySettings" (
    "id" TEXT NOT NULL DEFAULT 'local',
    "dailyLimit" INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT "DailyStudySettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyStudySettings_dailyLimit_check" CHECK ("dailyLimit" BETWEEN 1 AND 500)
);

CREATE TABLE "DailyStudyPlan" (
    "dayKey" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "senseIdsJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyStudyPlan_pkey" PRIMARY KEY ("dayKey")
);

INSERT INTO "DailyStudySettings" ("id", "dailyLimit") VALUES ('local', 30);
