# Filippo

Aplikacja do nauki włoskich słów i wyrażeń z ćwiczeniami cloze, powtórkami FSRS i profilem gramatycznym.

## Uruchomienie

### Docker

Zainstaluj i uruchom Docker Desktop. W katalogu projektu utwórz plik `.env` na podstawie `.env.example`, jeśli jeszcze go nie masz, i ustaw w nim `OPENAI_API_KEY`, aby korzystać z generowania. Klucz jest przekazywany do kontenera podczas uruchomienia, nie jest wbudowany w obraz.

Zatrzymaj poprzednią instancję aplikacji, a następnie uruchom:

```sh
docker compose up -d --build
```

Aplikacja działa pod `http://localhost:3000/`. Do zatrzymania służy `docker compose down`; ponowne uruchomienie to `docker compose up -d`. Po zmianach kodu użyj ponownie `docker compose up -d --build`. Stan można sprawdzić przez `docker compose ps`, a komunikaty przez `docker compose logs -f`.

Migracje nie są wykonywane przy starcie aplikacji. Jeśli schemat bazy wymaga aktualizacji, uruchom je osobno przez `docker compose run --rm filippo npm run db:migrate`. Jeśli port 3000 jest zajęty, wybierz inny, np. `FILIPPO_PORT=3001 docker compose up -d --build`.

### Bez Dockera

Wymagany Node.js 24 lub nowszy. Uruchom z katalogu głównego repozytorium:

```sh
npm install
npm run start:dev
```

Otwórz `http://localhost:3000/`, aby zobaczyć plan nauki i kontynuować sesję. Taksonomia jest dostępna pod `http://localhost:3000/taxonomy.html`, a profil pod `http://localhost:3000/profile.html`. Domyślny port to `3000`; zmienisz go przez `PORT`. Serwer nasłuchuje na wszystkich interfejsach (`0.0.0.0`).

Strona `http://localhost:3000/lexical-senses.html` pozwala sprawdzić istniejące znaczenia, wygenerować propozycje i zapisać wybrane `LexicalSense`. Generowanie wymaga `OPENAI_API_KEY` i `OPENAI_MODEL` w `.env`; nazwę modelu wybierasz w konfiguracji, bez domyślnej wartości w kodzie. Opcjonalny `OPENAI_EXERCISE_MODEL` pozwala wskazać inny model dla ćwiczeń. Klucz pozostaje na serwerze. Odpowiedź OpenAI korzysta ze skilla `create-lexical-senses`, Structured Outputs i wyszukiwania w sieci.

## Dane i walidacja

Dane źródłowe i schematy JSON znajdują się w `.ai/docs/`. Przy uruchomieniu aplikacja waliduje taksonomię i profil, a następnie sprawdza zgodność profilu z taksonomią oraz wyliczeniami Beta-Binomial. Błędne dane uniemożliwiają start i powodują komunikat błędu.

## API

- `GET /api/taxonomy`
- `GET /api/profile`
- `POST /api/lexical-senses/exercise-generation-input` — `{ "ids": ["id-zapisanego-znaczenia"] }`; zwraca wyłącznie `{ "lexical_senses": [...] }` z projekcjami wybranych znaczeń. To odczyt; nie wywołuje AI ani nie zapisuje zadań.
- `POST /api/lexical-senses/check` — `{ "items": ["casa"] }`; zwraca istniejące znaczenia i `checkId`.
- `POST /api/lexical-senses/generate` — `{ "items": ["casa"], "checkId": "..." }`; zwraca propozycje, `deferred`, `coverage` i `draftId`.
- `POST /api/lexical-senses/save` — `{ "draftId": "...", "selected": [{ "index": 0, "definition_pl": "..." }] }`; zwraca wynik zapisu dla każdego wyboru.

## Baza danych

Filippo korzysta z PostgreSQL, w tym Neon. Ustaw w `.env` pulowany `DATABASE_URL` oraz bezpośredni `DATABASE_URL_UNPOOLED` dla migracji. Oba adresy zawierają dane dostępowe; nie zapisuj ich w repozytorium.

Uruchom `npm run db:generate`, aby wygenerować klienta Prisma, oraz `npm run db:migrate`, aby zastosować migracje. Schemat i migracje są w `prisma/postgres/`. Docker Compose pobiera konfigurację z `.env`; po zmianie adresu bazy lub kodu przebuduj i uruchom kontener ponownie.

Propozycje i identyfikatory weryfikacji są przechowywane w pamięci serwera przez ograniczony czas. Po restarcie trzeba ponowić weryfikację i generowanie. Ponowny zapis tego samego znaczenia nie tworzy drugiego rekordu.

## Polecenia

- `npm test`
- `npm run build`
- `npm start` (po zbudowaniu)

Testy bazodanowe wymagają oddzielnej gałęzi Neon. W `.env.test.local` ustaw `TEST_DATABASE_URL` (połączenie pulowane) oraz `TEST_DATABASE_URL_UNPOOLED` (bezpośrednie), oba dla tej samej gałęzi testowej; w `.env` pozostaje `DATABASE_URL` aplikacji. Pliki zawierają dane dostępowe i nie należą do repozytorium. Testy odrzucają endpoint aplikacji, tworzą osobny schemat dla każdego przypadku, stosują aktualne migracje PostgreSQL i usuwają schemat po zakończeniu. Wymagają sieci i mogą trwać dłużej niż testy bez bazy. Przerwanie procesu może pozostawić schematy o nazwach zaczynających się od `test_` na gałęzi testowej.

## Automatyczne wdrażanie do Google Cloud

Push do `main` uruchamia [GitHub Actions](.github/workflows/deploy.yml), które wykonuje pełny zestaw `npm test` na gałęzi testowej Neon bez logowania do GCP. Po testach GitHub Actions buduje obraz Dockera i wysyła go do Artifact Registry. Następnie wykonuje migrację z użyciem sekretu GitHuba i aktualizuje obraz dwóch skonfigurowanych usług Cloud Run. Istniejące ustawienia usług, w tym IAP aplikacji i prywatny dostęp workera, pozostają w GCP. Błąd testów, budowania lub migracji zatrzymuje dalsze etapy. Aplikacja ani Docker Compose nie uruchamiają migracji przy starcie.

Wyniki testów, budowania i wdrożenia są widoczne w GitHub Actions. Kolejne uruchomienia workflow są kolejkowane, aby nie przerywać trwającej migracji lub wdrożenia. Workflow uruchamia się po pushu do `main`; nie uruchamia się na pull requestach ani po pushach do innych gałęzi.

### Jednorazowa konfiguracja

- Przygotuj projekt GCP z aktywnym rozliczaniem oraz usługami Artifact Registry, Cloud Run, Secret Manager, IAM Credentials, Security Token Service i IAP. Utwórz repozytorium obrazów Docker w wybranym regionie.
- Skonfiguruj Workload Identity Federation dla GitHub Actions i konto usługi, pod które GitHub będzie się uwierzytelniał. Ogranicz provider do tego repozytorium i `refs/heads/main`, najlepiej po niezmiennym `repository_id`. Przypisz uprawnienie `roles/iam.workloadIdentityUser` do konta usługi GitHub dla tego repozytorium. Nie twórz pliku klucza konta usługi. Zobacz [instrukcję Google](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines).
- Utwórz konto uruchamiające aplikację. Konto GitHub potrzebuje uprawnień do zapisu obrazów w Artifact Registry, wdrażania Cloud Run i używania konta aplikacji. Konto aplikacji musi móc odczytać potrzebne sekrety. Konto Cloud Build i bucket na kod źródłowy nie są wymagane.
- W ustawieniach obu usług Cloud Run skonfiguruj `OPENAI_MODEL`, a opcjonalnie `OPENAI_EXERCISE_MODEL` dla ćwiczeń. Workflow nie zmienia tych wartości; ustawienia lokalnego `.env` nie są przesyłane do Cloud Run.
- Utwórz w Secret Managerze sekrety `filippo-database-url` i `filippo-openai-api-key`. Adres migracji i dane testowej gałęzi pozostają w sekretach GitHub Actions. Nie umieszczaj wartości sekretów w Git ani w zmiennych GitHub.
- W GitHub Actions **Secrets** ustaw `NEON_TEST_DATABASE_URL` i `NEON_TEST_DATABASE_URL_UNPOOLED` na adresy wyłącznie testowej gałęzi Neon. Adresów produkcyjnych nie zapisuj w sekretach testów GitHub. Testy potrzebują też zmiennej `NEON_PRODUCTION_DATABASE_HOST` z samą nazwą hosta produkcyjnego Neon, bez danych logowania; służy wyłącznie do odrzucenia przypadkowego wskazania produkcji jako bazy testowej. Aktualizuj ją przy każdej zmianie endpointu bazy aplikacji.
- W GitHub Actions **Secrets** ustaw `NEON_PRODUCTION_DATABASE_URL_UNPOOLED` na bezpośredni adres produkcyjnej bazy. Musi wskazywać tę samą bazę co `filippo-database-url` w GCP. GitHub weryfikuje host migracji, ale proces nie porównuje go z adresem aplikacji w GCP; aktualizuj obie konfiguracje razem.
- Skonfiguruj IAP i uprawnienie dostępu dla swojego konta Google. Przy projekcie bez organizacji pierwsza konfiguracja OAuth może wymagać konsoli Google Cloud. Skrypt nadaje agentowi IAP uprawnienie wywoływania usługi; dostęp użytkownika należy skonfigurować osobno.
- W ustawieniach repozytorium GitHub, w **Settings → Secrets and variables → Actions → Variables**, ustaw:

Dla repozytorium `pawelfree/filippo` identyfikator repozytorium to `1432412034`, a identyfikator właściciela to `737267`. Przykładowy warunek providera WIF ograniczający dostęp do pushów z `main`:

```text
assertion.repository_id == '1432412034' && assertion.repository_owner_id == '737267' && assertion.ref == 'refs/heads/main' && assertion.event_name == 'push' && assertion.workflow_ref == 'pawelfree/filippo/.github/workflows/deploy.yml@refs/heads/main'
```

Zmienne repozytorium:

| Zmienna | Wartość |
| --- | --- |
| `GCP_PROJECT_ID` | Identyfikator projektu GCP |
| `GCP_PROJECT_NUMBER` | Numer projektu GCP |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | Pełna nazwa skonfigurowanego providera |
| `GCP_GITHUB_SERVICE_ACCOUNT` | Adres konta usługi używanego przez GitHub Actions |
| `GCP_RUNTIME_SERVICE_ACCOUNT` | Adres konta aplikacji |
| `NEON_PRODUCTION_DATABASE_HOST` | Sama nazwa hosta bazy aplikacji, bez użytkownika i hasła; potrzebna już do testów |
| `GCP_REGION` | Opcjonalnie; domyślnie `europe-west1` |
| `GCP_CLOUD_RUN_SERVICE` | Opcjonalnie; domyślnie `filippo` |
| `GCP_ARTIFACT_REPOSITORY` | Opcjonalnie; domyślnie `filippo` |

Po skonfigurowaniu GCP i zmiennych GitHub workflow musi zostać włączony do gałęzi `main`; dopiero push zawierający te pliki może uruchomić automatyzację. Sprawdź przebieg w zakładce **Actions** oraz dostęp do wdrożonej usługi swoim i nieuprawnionym kontem.

Przed włączeniem zadań w tle skonfiguruj kolejkę, konta IAM, zmienne GitHub i harmonogram zgodnie z [instrukcją zadań w tle](docs/zadania-w-tle-gcp.md). Workflow aktualizuje obrazy istniejącej aplikacji oraz prywatnego workera; ich konfiguracja i uprawnienia pozostają w GCP. Po wdrożeniu sprawdź pełną ścieżkę i odzyskiwanie na swoim projekcie. Powrót do poprzedniego obrazu nie cofa zmian schematu bazy.

Kod przeglądarki jest w `src/browser/*.ts`. `npm run build` kompiluje go do `dist/browser/*.js`, a Nest udostępnia wynik pod `/assets/`. `npm run start:dev` kompiluje skrypty przy starcie; po zmianie kodu przeglądarki uruchom to polecenie ponownie.

## GOV.UK Frontend

Projekt udostępnia komponenty GOV.UK Frontend 6 z własnym fontem i kolorem marki Filippo. Konfiguracja znajduje się w `src/styles/govuk.scss`; `npm run build` i `npm run start:dev` kompilują CSS i udostępniają także JavaScript biblioteki pod `/assets/`. Istniejące ekrany zachowują swoje komponenty — nowy element można zbudować z klas GOV.UK opisanych w [dokumentacji komponentów](https://design-system.service.gov.uk/components/).

Przy tworzeniu ekranów używaj własnej identyfikacji Filippo, bez logo, korony i fontu GOV.UK. Teksty i interaktywne komponenty wymagają polskiej lokalizacji. Elementy nieobjęte biblioteką można stylować we własnym CSS.
