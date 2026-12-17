# Zadania w tle: konfiguracja w GCP

Konfiguracja usług, kolejki i kont pozostaje w GCP. GitHub Actions buduje jeden obraz, wykonuje migrację Neon i aktualizuje wyłącznie obraz istniejących usług `filippo` i `filippo-worker`. Nie ustawia zmiennych środowiskowych, kont, sekretów, uprawnień, IAP ani skalowania tych usług. Jeśli worker nie istnieje, etap wdrożenia zatrzyma się przed aktualizacją aplikacji.

## Istniejące zasoby

W projekcie `filippo-carrento-pl` w regionie `europe-west1` potrzebne są kolejka `filippo-jobs`, konto aplikacji `filippo-runtime`, konta wywołujące `filippo-tasks` i `filippo-scheduler` oraz prywatna usługa `filippo-worker`. Aplikacja pozostaje chroniona IAP. Obie usługi korzystają z konta `filippo-runtime`, sekretów `filippo-database-url`, `filippo-openai-api-key` i tej samej bazy Neon. Nie ustawiaj sekretów jako tekstowych zmiennych ani nie twórz plików kluczy kont usługowych.

Konto `filippo-runtime` potrzebuje roli Cloud Tasks Enqueuer. Na koncie `filippo-tasks` rola Service Account User musi być nadana `filippo-runtime` oraz agentowi usługi Cloud Tasks. Po utworzeniu workera nadaj kontom `filippo-tasks` i `filippo-scheduler` rolę Cloud Run Invoker **na usłudze workera**. Konfiguracja Scheduler wymaga, aby osoba tworząca harmonogram mogła użyć konta `filippo-scheduler`. Nie udostępniaj workera publicznie i nie włączaj na nim IAP. Uprawnienie Cloud Tasks Viewer dodane wcześniej kontu `github-deploy` nie jest już potrzebne do wdrażania obrazów.

## Pierwsze utworzenie workera i wdrożenie

Przed przełączeniem sprawdź, czy nie ma aktywnych zadań. Nowy obraz musi najpierw powstać w Artifact Registry: push zmian na `main` uruchomi testy, budowę i migrację; dopóki `filippo-worker` nie istnieje, etap wdrożenia zakończy się błędem bez aktualizacji obrazu aplikacji. Migracje są addytywne, lecz zostaną już wykonane. Następnie w Google Cloud Console utwórz `filippo-worker` z obrazem z tego uruchomienia workflow i ustaw jego konfigurację poniżej. Ustaw także zmienne w istniejącej usłudze `filippo`. Po skonfigurowaniu obu usług i nadaniu dostępu do workera ponów nieudany etap **deploy** tego samego uruchomienia GitHub Actions. Użyje on dokładnie obrazu utworzonego wcześniej.

Podczas tworzenia workera skonfiguruj:

- Region `europe-west1`; nazwa `filippo-worker`; uwierzytelnienie wymagane, bez publicznego dostępu i bez IAP.
- Konto usługi `filippo-runtime@filippo-carrento-pl.iam.gserviceaccount.com`.
- Command `node`, argument `dist/background-tasks/worker-main.js`.
- Request-based billing, minimum instancji 0, concurrency 1, request timeout 480 sekund.
- Sekrety `DATABASE_URL` z `filippo-database-url:latest` oraz `OPENAI_API_KEY` z `filippo-openai-api-key:latest`.
- Wartości środowiska opisane poniżej, w tym wybrany przez użytkownika model OpenAI.

W usłudze `filippo` ustaw te same zmienne środowiskowe, zachowując istniejące IAP, tożsamość usługi i sekrety. Sprawdź minimum instancji usługi i rewizji, aby nie pozostała włączona stale działająca instancja. Przy zmianie konfiguracji Cloud Run tworzy nową rewizję; nie usuwaj istniejących zmiennych ani sekretów.

| Zmienna Cloud Run | Wartość |
| --- | --- |
| `GOOGLE_CLOUD_PROJECT` | `filippo-carrento-pl` |
| `TASKS_REGION` | `europe-west1` |
| `TASKS_QUEUE` | `filippo-jobs` |
| `TASKS_WORKER_URL` | `https://filippo-worker-943492253743.europe-west1.run.app` |
| `TASKS_INVOKER_SERVICE_ACCOUNT` | `filippo-tasks@filippo-carrento-pl.iam.gserviceaccount.com` |
| `OPENAI_MODEL` | Obecnie używany model OpenAI |
| `OPENAI_EXERCISE_MODEL` | Opcjonalnie osobny model ćwiczeń; jeśli nie podano, używany jest `OPENAI_MODEL` |
| `FILIPPO_DISABLE_BACKGROUND_GENERATION` | Opcjonalnie `1`, aby wyłączyć okresowe przygotowanie ćwiczeń; domyślnie `0` |
| `TZ` | `Europe/Warsaw` |

Domyślny adres `run.app` workera musi być włączony. Powyższy adres jest deterministycznym adresem usługi w tym projekcie; sprawdź go po utworzeniu usługi. Przy zmianie nazwy usługi w GCP skrypt wdrożenia nadal używa nazwy aplikacji z dopiskiem `-worker`.

## Scheduler i sprawdzenie

W Google Cloud Console włącz Cloud Scheduler i utwórz zadanie HTTP `filippo-reconcile` w `europe-west1`, harmonogram `0 2,8,14,20 * * *`, strefa `Europe/Warsaw`. Cel to POST pod `https://filippo-worker-943492253743.europe-west1.run.app/internal/tasks/reconcile`, z tokenem OIDC konta `filippo-scheduler@filippo-carrento-pl.iam.gserviceaccount.com` i audience `https://filippo-worker-943492253743.europe-west1.run.app`. Uruchom je ręcznie i sprawdź kod 204 w logach. Konto tworzące harmonogram potrzebuje prawa użycia konta `filippo-scheduler`.

Sprawdź, że anonimowy dostęp do workera jest odrzucany, a po zamknięciu strony wykonują się generowanie znaczeń, ćwiczeń, zdjęcia oraz weryfikacja. Sprawdź ponowienie po wygaszeniu instancji i błędy w administracji. Przy niejednoznacznym przerwaniu synchronicznego kroku weryfikacji zadanie pokazuje błąd zamiast automatycznie powtarzać płatne wywołanie.

W Cloud Monitoring ustaw powiadomienia dla błędów Cloud Tasks i workera oraz braku uruchomień Scheduler; utwórz budżety GCP i OpenAI. Przy rollbacku wstrzymaj tworzenie nowych zadań i Scheduler, zaczekaj na aktywne kroki i uzgodnij stan kolejki z bazą. Przywrócenie starszej wersji wymaga osobnego uzgodnienia zadań w bazie i kolejce. Migracje nie cofają się automatycznie.
