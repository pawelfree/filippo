# Wznowienie sesji i granice modułów

Status: active
Created: 2026-12-09

## Problem i zakres

Identyfikator sesji istnieje tylko w przeglądarce, a serwis cloze i inne funkcje są składane bezpośrednio w module głównym. Ten etap realizuje fazy 2–4 [specyfikacji kierunkowej](2026-12-09-aplikacja-nauki-architektura.md), zachowując istniejące dane i zasady nauki.

## Zachowanie

- Serwer odczytuje ostatnią niezakończoną sesję według czasu zmiany i stabilnego porządku ID, uwzględniając kolejkę i kursor; nie zmienia historii zleceń ani żadnych danych podczas odczytu.
- Po utracie identyfikatora przeglądarka może wznowić potwierdzoną pozycję; informuje o braku niezapisanego tekstu. Niezidentyfikowane stare i cudze oczekujące odpowiedzi pozostają zachowane i nie są wysyłane do innej sesji.
- Odpowiedź formalna starszej sesji nie może powtórzyć oceny po późniejszej ocenie tego samego znaczenia w innej sesji. Sprawdzenie i zapis pozostają w tej samej transakcji; ponowienie istniejącego zdarzenia jest idempotentne.
- Moduły Nest udostępniają zależności przez eksporty; transakcja odpowiedzi i zasady FSRS oraz profilu pozostają bez zmian. Istniejące ekrany, API i dane są zachowane.

## Kryteria akceptacji

- [x] Wznowienie po utracie localStorage, wybór najnowszej sesji, failed i utrwalenia.
- [x] Zapis oczekującej odpowiedzi jest związany z sesją; stare i niepasujące nie są wysyłane.
- [x] Równoległe sesje nie powodują ponownej formalnej oceny ani obserwacji gramatycznej.
- [x] Moduły mają jawne eksporty i kontener oraz dotychczasowe API działają.
- [ ] Pełny przepływ i istniejące reguły sprawdzone na kontrolowanych danych; responsywność i dostępność zweryfikowane.

## Open questions

Brak blokujących decyzji. Zasady przywracania po resecie muszą zachować istniejące unieważnienie sesji.

## Weryfikacja

Wszystkie 58 testów przechodzi, w tym test pełnej aplikacji i test transakcyjnej odmowy drugiej oceny. Kontrola wizualna i dostępności w prawdziwej przeglądarce pozostaje niewykonana z powodu niedostępnego hosta przeglądarki; nie wykonano zewnętrznego wywołania AI w lokalnym przebiegu.
