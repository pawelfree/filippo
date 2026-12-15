# Większa czcionka ćwiczenia cloze

Data: 2026-12-15
Status: w toku

Cel: powiększyć tekst ćwiczenia cloze o 50%, także na małych ekranach.
Specyfikacja: brak osobnej specyfikacji dla niewielkiej zmiany prezentacji.

Działania: powiększono tekst zdań, luk, etykiet i elementów sterujących karty ćwiczenia; usunięto zmniejszenie zdań na wąskich ekranach. Rozmiary wyprowadzono z tokenów typografii GOV.UK.

Kontrole: kompilacja systemu stylów zakończona pomyślnie; oba testy zasobów i tokenów GOV.UK przeszły. Próba wizualnej kontroli w przeglądarce nie powiodła się, ponieważ usługa przeglądarki była niedostępna.

Decyzje: zmiana dotyczy karty aktywnego ćwiczenia, zgodnie z przedstawionym przykładem. Bez zmian pozostały nawigacja i liczniki.

Nierozwiązane: brak wizualnej kontroli w przeglądarce.
Status: zakończono.

Po uwadze użytkownika przebudowano obraz i odtworzono kontener poleceniem `docker compose up -d --build`; kontener został uruchomiony.

Korekta na prośbę użytkownika: przywrócono pierwotny rozmiar etykiet, przycisków i podpowiedzi, pozostawiając większe zdania oraz lukę. Kompilacja stylów i pełny build obrazu zakończyły się pomyślnie; kontener odtworzono i uruchomiono.
