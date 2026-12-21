# Usunięcie komunikatu Again

Data: 2026-12-21  
Status: zakończony

Cel: usunąć zbędny komunikat „Naciśnij Again lub Enter, aby przejść dalej” z ekranu oceny cloze, zachowując działanie przycisku i klawisza Enter. Powiązana [specyfikacja](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Działania: sprawdzono zrzut ekranu i źródło komunikatu; zmiana dotyczy wyłącznie tekstu statusu.

Weryfikacja: `npm run build:browser` zakończony poprawnie, w tym budowanie stylów design systemu. Testy `cloze-screen` i `govuk-assets`: 51 zaliczonych, w tym przepływ błędnej odpowiedzi, Enter i mobilny przycisk oceny. `git diff --check` bez uwag.

Decyzja i wynik: status jest czyszczony podczas pokazywania oceny; przycisk Again i klawisz Enter zachowują dotychczasowe działanie. Sprawdzenie przeprowadzono w testowym DOM, bez osobnej kontroli wizualnej na urządzeniu. Nierozwiązane problemy: brak znanych.
