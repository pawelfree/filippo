# Przywrócenie jasnego widoku rozkładów

Data: 2026-12-17. Status: w toku.

Cel: przywrócić wygląd wykresów w jasnym widoku i zapewnić czytelność wykresów w widoku przyciemnianym przez przeglądarkę. Powiązana [specyfikacja statystyk](../specs/implemented/2026-10-26-fsrs-learning-statistics.md).

Przyczyna: reguły `prefers-color-scheme: dark` zakładały, że cała aplikacja korzysta z ciemnego motywu; w praktyce strona może pozostawać jasna mimo ciemnej preferencji systemu.

Usunięto ciemne kolory wykresów narzucone samą preferencją systemu; zachowano oryginalną paletę jasnego widoku. Dla automatycznego przyciemniania ustawiono lokalne `color-scheme: only light` oraz białe tło wykresu, by zachować kontrast. Ta metoda zależy od implementacji przeglądarki i nie została potwierdzona na telefonie użytkownika.

Kontrole: kompilacja design systemu oraz sześć testów widoku i zasobów GOV.UK przeszły. Pierwsze uruchomienie testu HTTP odrzucono w sandboxie (`EPERM`), powtórzenie z dostępem lokalnym przeszło. Próba kontroli wizualnej z użyciem dostępnego narzędzia przeglądarki nie powiodła się, ponieważ host przeglądarki był niedostępny. Zmiany lokalne nie zostały wdrożone.

Status: zmiana lokalna ukończona; wizualna kontrola telefonu i jasnego widoku pozostaje otwarta.
