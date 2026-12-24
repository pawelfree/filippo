# Administracja, raporty i nawigacja mobilna

Status: active
Created: 2026-12-18

## Problem
Administracja łączy raporty i ustawienia, raporty różnią się formatem, długie komunikaty utrudniają czytanie, a mobilny kosz i wcięcia nawigacji zabierają miejsce.

## Zachowanie i zakres
Menu Administracja ma pozycje Raporty i Ustawienia. Raporty obejmują przegląd i historie znaczeń, ćwiczeń oraz zdjęć; ustawienia obejmują zarządzanie nauką, FSRS, weryfikacje i ćwiczenia wymagające uwagi. Historyczne odnośniki do sekcji nadal otwierają właściwy widok. Wszystkie historie używają układu historii znaczeń: filtrów stanów, identyfikatora, daty, stanu, informacji i dostępnych akcji. Szczegóły identyfikatora oraz informacje są dostępne w oknach, z przywróceniem fokusu. Pusta informacja pozostaje pusta. Zachować postęp, nazwy zdjęć, błędy, ponowienia i wyniki. Mobilne pole i kosz mieszczą się w jednym wierszu, kosz ma tło panelu. Elementy menu pierwszego poziomu są wyrównane.

## Kryteria akceptacji
- [x] Podmenu kieruje do właściwych paneli, stare odnośniki działają, a ukryty widok nie pokazuje paneli drugiego widoku.
- [x] Każda historia ma wspólny format i filtry, a informacje i szczegóły otwierają się w dialogu bez utraty danych lub fokusu.
- [ ] Mobilny przycisk kosza i menu mają wymagany układ przy jasnym i ciemnym motywie.
- [x] Testy i build przechodzą; działanie na telefonie i w przeglądarce jest zweryfikowane lub ograniczenia są zapisane.

## Pytania otwarte
Brak. [Dziennik](../runs/2026-12-18-podzial-administracji-raporty.md), [dotychczasowy przegląd](2026-12-17-przeglad-administracji.md).

## Postęp — 2026-12-18

Wdrożono dwa adresowalne widoki administracji, podmenu na wszystkich stronach i trzy ujednolicone raporty ze wspólnym oknem informacji. Zachowano listy i funkcje, a listę znaczeń zadania ćwiczeń pobiera jeden zbiorczy odczyt. Testy obejmują filtry, okna, przywracanie fokusu, podział i starsze odnośniki. Formularz i menu sprawdzono w Chromium przy szerokości 400 px, także z przykładowym raportem i otwartym dialogiem. Wizualna kontrola ciemnego motywu oraz rzeczywistego iPhone’a pozostaje otwarta; styl korzysta ze wspólnych tokenów obu motywów.

2026-12-24: tabelę ćwiczeń wymagających uwagi dostosowano do wąskiego ekranu przez pionowe ułożenie pól. Kontrola wizualna na telefonie pozostaje otwarta; szczegóły w [dzienniku](../runs/2026-12-24-mobilne-cwiczenia-wymagajace-uwagi.md).
