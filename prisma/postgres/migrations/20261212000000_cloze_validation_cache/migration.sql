ALTER TABLE "ClozeExercise" ADD COLUMN "validationRevision" INTEGER;

CREATE FUNCTION "invalidate_cloze_exercise_validation"() RETURNS trigger AS $$
BEGIN
  IF NEW."contentJson" IS DISTINCT FROM OLD."contentJson"
     OR NEW."lexicalSenseId" IS DISTINCT FROM OLD."lexicalSenseId"
     OR NEW."position" IS DISTINCT FROM OLD."position" THEN
    NEW."validationRevision" := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "cloze_exercise_validation_invalidation"
BEFORE UPDATE ON "ClozeExercise"
FOR EACH ROW EXECUTE FUNCTION "invalidate_cloze_exercise_validation"();

CREATE INDEX "ClozeExercise_validationRevision_lexicalSenseId_idx"
ON "ClozeExercise" ("validationRevision", "lexicalSenseId");
