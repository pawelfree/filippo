# Pełny ciemny motyw

Status: active  
Data: 2026-12-17

## Problem
Aplikacja ma jasny wygląd, a niektóre przeglądarki automatycznie przyciemniają jej treść. Prowadzi to do niespójnego wyglądu i nieczytelnych wykresów. Selektywne reguły ciemne zmieniały elementy w jasnej stronie.

## Zamierzone zachowanie i zakres
Aplikacja samodzielnie wyświetla czytelny ciemny motyw, gdy użytkownik wybrał ciemny schemat systemu lub przeglądarki, na telefonie i komputerze. Jasny wygląd pozostaje taki sam. Obejmuje nawigację, wszystkie widoki, formularze i ich stany, tabele, powiadomienia i wykresy. Używać tokenów GOV.UK i istniejącego procesu kompilacji. Nie zmieniać funkcjonalności, treści, danych, kolejności elementów ani sposobu działania aplikacji; nie dodawać przełącznika motywu.

## Kryteria akceptacji
- [ ] Wszystkie strony mają czytelne teksty, powierzchnie, formularze, kontrolki, linki, stany i wykresy w ciemnym schemacie; jasny schemat wygląda jak wcześniej.
- [ ] Systemowa zmiana schematu jest uwzględniana, przeglądarka nie stosuje drugiego automatycznego przyciemniania; motyw nie zmienia działania stron.
- [x] Style używają tokenów GOV.UK, kompilują się i przechodzą kontrole projektu.
- [ ] Oba motywy zweryfikowano wizualnie dla odpowiednich ekranów, także na telefonie; ograniczenia sprawdzenia opisano w dzienniku.

## Pytania otwarte
Brak. Automatyczne przyciemnianie zależy od przeglądarki; trzeba zweryfikować faktyczne zachowanie na urządzeniach.

## Postęp — 2026-12-17

Dodano wspólną paletę semantyczną opartą na GOV.UK, wariant ciemny dla ekranów i komponentów oraz deklarację obsługi obu schematów. Jasne reguły porównano automatycznie z poprzednią wersją; testy kontrastu i funkcji ekranów przeszły. Kontrola wizualna na komputerze i telefonie pozostaje otwarta, ponieważ dostępne narzędzie nie otrzymało dostępu do przeglądarki.
