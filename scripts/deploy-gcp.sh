#!/usr/bin/env bash
set -euo pipefail

required=(DEPLOY_PROJECT_ID DEPLOY_REGION DEPLOY_SERVICE DEPLOY_REPOSITORY DEPLOY_BUILD_ID)
for variable in "${required[@]}"; do
  if [[ -z "${!variable:-}" ]]; then printf 'Brak wymaganej konfiguracji: %s\n' "$variable" >&2; exit 1; fi
  if [[ ! "${!variable}" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]; then printf 'Niepoprawna konfiguracja: %s\n' "$variable" >&2; exit 1; fi
done
worker="${DEPLOY_SERVICE}-worker"
if [[ ${#worker} -gt 49 || ! "$worker" =~ ^[a-z][a-z0-9-]*[a-z0-9]$ ]]; then printf 'Niepoprawna nazwa usługi workera.\n' >&2; exit 1; fi
if [[ "${1:-}" == '--validate-only' ]]; then exit 0; fi
if [[ $# -ne 0 ]]; then printf 'Nieznany argument.\n' >&2; exit 1; fi

image="${DEPLOY_REGION}-docker.pkg.dev/${DEPLOY_PROJECT_ID}/${DEPLOY_REPOSITORY}/${DEPLOY_SERVICE}:${DEPLOY_BUILD_ID}"
# Both services and their environment, command, secrets, IAM and scaling are configured in GCP.
# Refuse to update the app if the private worker has not been created yet.
gcloud run services describe "$worker" --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --format='value(status.url)' >/dev/null
gcloud run services update "$worker" --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --image="$image"
gcloud run services update "$DEPLOY_SERVICE" --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --image="$image"
gcloud run services describe "$DEPLOY_SERVICE" --project="$DEPLOY_PROJECT_ID" --region="$DEPLOY_REGION" --format='value(status.url)'
