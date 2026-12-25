# Kolejka generowania ćwiczeń i ręczne uruchomienie

Status: active
Created: 2026-12-25

## Problem
Jednoczesne uruchamianie wielu dużych paczek ćwiczeń może przekroczyć limit OpenAI, a ręczne uruchomienie skanowania wymaga konsoli chmurowej. Ogólne błędy utrudniają diagnozę.

## Zachowanie i zakres
Automatyczne przygotowanie ćwiczeń przetwarza najwyżej dwie paczki jednocześnie, również gdy ich odpowiedzi OpenAI oczekują w tle. Dalsze paczki czekają w kolejce. Potwierdzony chwilowy limit ponawiany jest z opóźnieniem; wynik o nieznanym stanie nie jest ponownie generowany automatycznie. Znany identyfikator odpowiedzi jest wykorzystywany do wznowienia odczytu. Błędy są przedstawiane bezpiecznym, rozróżniającym komunikatem. W administracji użytkownik może uruchomić skan brakujących ćwiczeń, który działa w istniejącej kolejce, także po zamknięciu strony.

## Kryteria akceptacji
- [x] Limit dwóch paczek działa globalnie przy jednoczesnych workerach, podczas odpytywania i po wznowieniu; oczekujące paczki nie wygasają tylko dlatego, że czekają na miejsce.
- [x] Potwierdzony chwilowy 429 jest bezpiecznie odraczany; inne błędy i nieznany wynik nie powodują niejawnego ponawiania generowania.
- [x] Przycisk planuje skan przez istniejący mechanizm i pokazuje przyjęcie lub błąd; równoległe skany nie tworzą duplikatów.
- [ ] Testy i kompilacja przechodzą; ograniczenia weryfikacji interfejsu i infrastruktury są zapisane.

## Pytania
Brak. Powiązane: [zadania w tle](2026-12-17-niezawodne-zadania-w-tle.md), [diagnoza](../runs/2026-12-25-diagnoza-przerwanych-generowan.md).

## Postęp
Wdrożono limit dwukierunkowej współbieżności dla paczek w tle, ponowienia limitu do ośmiu prób i przycisk w raporcie. Testy na izolowanej bazie sprawdziły współbieżne przejęcia, długie oczekiwanie i równoczesne skany. Kontrola w rzeczywistej przeglądarce i GCP pozostaje otwarta; zobacz [dziennik](../runs/2026-12-25-kolejka-cwiczen-reczny-start.md).
