# Cloud Tasks bez przełącznika

Data: 2026-12-17. Status: zakończono zmianę lokalną; wdrożenie i weryfikacja GCP pozostają otwarte.

Cel: używać kolejek Cloud Tasks w aplikacji i workerze bez zmiennej przełączającej. Specyfikacja: [niezawodne zadania w tle](../specs/2026-12-17-niezawodne-zadania-w-tle.md).

Usunięto warunki włączenia kolejki oraz automatyczne lokalne zegary. Konfiguracja Cloud Tasks jest wymagana przy starcie obu procesów; zlecenia zapisują outbox niezależnie od dawnej zmiennej. Zaktualizowano instrukcję GCP oraz decyzję o czterech wywołaniach Scheduler dziennie.

Kontrole: `npx tsc -p tsconfig.json --noEmit` zakończył się pomyślnie. Dwa testy jednostkowe publikacji i zapisu zadania do outbox przeszły. Pełnego zestawu i testów z prawdziwym GCP nie uruchomiono; dotychczasowe testy zakładające lokalne zegary mogą wymagać dostosowania. Nie zbudowano obrazu ani nie wdrożono zmian.

Pozostaje: skonfigurować i wdrożyć worker oraz uprawnienia, wykonać migracje i sprawdzić przepływy w GCP. Bez workera i uprawnień sam redeploy aplikacji nie zapewnia działania zadań.
