# Konfiguracja Neon PostgreSQL

- Data: 2026-12-11
- Status: zakończono
- Cel: skonfigurować Neon, podłączyć aplikację do PostgreSQL i sprawdzić działanie.
- Specyfikacja: [Neon PostgreSQL](../specs/implemented/2026-12-11-neon-postgresql.md).
- Działania: zainstalowano CLI i instrukcje Neon, połączono wskazany projekt, wykonano `neon deploy`; dodano schemat i klienta PostgreSQL obok SQLite, migrację danych, wybór bazy i konfigurację Dockera. Zachowano wcześniejsze zmiany użytkownika.
- Dane: przeniesiono migawkę SQLite w transakcji po sprawdzeniu pustej bazy docelowej. Zawartość każdej tabeli porównano ze źródłem; 101 znaczeń i 361 ocen FSRS. Zweryfikowano brak zmian lokalnego źródła do chwili przełączenia kontenera.
- Kontrole: migracja próbna na osobnej gałęzi Neon; `npm run build` pomyślnie; 157 testów przeszło; serwer Docker zwrócił HTTP 200 dla znaczeń, FSRS i Dzisiaj; na gałęzi testowej odpowiedź cloze i zapis oceny FSRS zwróciły HTTP 201.
- Decyzje: aplikacja używa pulowanego połączenia, migracje bezpośredniego; limit transakcji PostgreSQL zwiększono po błędzie P2028 spowodowanym opóźnieniem sieci.
- Otwarte kwestie: `npm audit --omit=dev` zgłasza 6 problemów wysokiego poziomu w zależnościach Prisma i Nest/Multer; aktualizacje nie zostały wykonane. Gałąź Neon znajduje się w regionie USA, co może zwiększać opóźnienia.
- Wynik: uruchomiony kontener korzysta z Neon; lokalna baza SQLite pozostaje zachowana jako źródło poprzedniego stanu.
