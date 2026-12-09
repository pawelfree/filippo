# Ujednolicenie wartości wizualnych design systemu

Data: 2026-12-09
Status: zakończono

Cel: zastąpić wartości wizualne zapisane w stylach aplikacji dostępnymi tokenami GOV.UK, zachowując funkcjonalność ekranów.

Powiązane specyfikacje: [ekran Dzisiaj i nawigacja](../specs/2026-12-09-ekran-dzisiaj-nawigacja.md), [architektura aplikacji](../specs/2026-12-09-aplikacja-nauki-architektura.md).

Działania: przeniesiono arkusze ekranów do Sass i użyto kolorów, typografii, odstępów, obramowań oraz punktów przełamania GOV.UK. Zastosowano wspólną konfigurację biblioteki i zielony kolor z jej palety; poprzednie adresy CSS pozostają dostępne. Rozmiary zależne od danych są nadal obliczane dynamicznie. Dodano kontrolę tokenów i serwowania arkuszy oraz poprawiono układ menu na małych ekranach.

Kontrole: `npm run build` pomyślnie; `npm test` 90/90; w Safari sprawdzono renderowanie i zawartość ekranu taksonomii. Pełnego przeglądu wizualnego każdego ekranu i szerokości nie wykonywano. Używano istniejącego serwera, bez jego zamykania.

Wynik: style ekranów budowane są z tokenów GOV.UK. Brak nowych lokalnych palet i skal.
