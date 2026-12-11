#!/usr/bin/env bash
set -euo pipefail

required=(DEPLOY_PROJECT_ID DEPLOY_PROJECT_NUMBER DEPLOY_REGION DEPLOY_SERVICE DEPLOY_REPOSITORY DEPLOY_SERVICE_ACCOUNT DEPLOY_BUILD_ID DATABASE_URL_SECRET DATABASE_URL_UNPOOLED_SECRET OPENAI_API_KEY_SECRET)
for variable in "${required[@]}"; do
  if [[ -z "${!variable:-}" ]]; then printf 'Brak wymaganej konfiguracji: %s\n' "$variable" >&2; exit 1; fi
done
# These values become GCP resource names and gcloud flags, never shell commands.
for variable in DEPLOY_PROJECT_ID DEPLOY_REGION DEPLOY_SERVICE DEPLOY_REPOSITORY DEPLOY_BUILD_ID DATABASE_URL_SECRET DATABASE_URL_UNPOOLED_SECRET OPENAI_API_KEY_SECRET; do
  if [[ ! "${!variable}" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]; then printf 'Niepoprawna konfiguracja: %s\n' "$variable" >&2; exit 1; fi
done
if [[ ! "$DEPLOY_PROJECT_NUMBER" =~ ^[0-9]+$ || ! "$DEPLOY_SERVICE_ACCOUNT" =~ ^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.iam\.gserviceaccount\.com$ || ${#DEPLOY_SERVICE} -gt 48 ]]; then
  printf 'Niepoprawny numer projektu, konto usługi lub nazwa usługi.\n' >&2; exit 1
fi
if [[ "${1:-}" == '--validate-only' ]]; then exit 0; fi
if [[ $# -ne 0 ]]; then printf 'Nieznany argument.\n' >&2; exit 1; fi

image="${DEPLOY_REGION}-docker.pkg.dev/${DEPLOY_PROJECT_ID}/${DEPLOY_REPOSITORY}/${DEPLOY_SERVICE}:${DEPLOY_BUILD_ID}"
migration_job="${DEPLOY_SERVICE}-migrate"
db_secrets="DATABASE_URL=${DATABASE_URL_SECRET}:latest,DATABASE_URL_UNPOOLED=${DATABASE_URL_UNPOOLED_SECRET}:latest"

gcloud run jobs deploy "$migration_job" \
  --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --image="$image" \
  --service-account="$DEPLOY_SERVICE_ACCOUNT" --tasks=1 --parallelism=1 --max-retries=0 \
  --set-secrets="$db_secrets" --command=npm --args=run,db:migrate --execute-now --wait

gcloud run deploy "$DEPLOY_SERVICE" \
  --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --image="$image" \
  --service-account="$DEPLOY_SERVICE_ACCOUNT" --no-allow-unauthenticated --invoker-iam-check --iap \
  --update-secrets="${db_secrets},OPENAI_API_KEY=${OPENAI_API_KEY_SECRET}:latest" \
  --update-env-vars=TZ=Europe/Warsaw

gcloud run services add-iam-policy-binding "$DEPLOY_SERVICE" \
  --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" \
  --member="serviceAccount:service-${DEPLOY_PROJECT_NUMBER}@gcp-sa-iap.iam.gserviceaccount.com" \
  --role=roles/run.invoker --quiet

gcloud run services describe "$DEPLOY_SERVICE" --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" \
  --format='value(status.url)'
