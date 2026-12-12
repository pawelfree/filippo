# Ostrzeżenia adresów źródeł

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: rozpoznawać adresy HTTP(S) w opisach źródeł i poprawić wyświetlanie fałszywych ostrzeżeń istniejących propozycji.
- Stwierdzono 49 oczekujących propozycji z ostrzeżeniem, w których adresy występują wewnątrz opisów źródeł.
- Walidacja wykrywa poprawnie zbudowany adres HTTP(S) również wewnątrz opisu lub linku Markdown; brak i niepoprawne adresy nadal wywołują ostrzeżenie. Nie sprawdza poprawności źródła ani działania odnośnika.
- Przy pobieraniu propozycji ponownie oceniany jest wyłącznie warunek adresu; nieaktualny komunikat jest usuwany z odpowiedzi API, pozostałe ostrzeżenia i oryginalnie zapisane dane pozostają bez zmian. Brak migracji i masowych zapisów do bazy.
- Testy adresów, selektywnego usuwania komunikatu, błędów generowania i zapisu propozycji przeszły; build i git diff --check poprawne.
- Przed wdrożeniem nie było aktywnych zleceń. Lokalny kontener przebudowany; działające API zwróciło 40 bieżących propozycji i 0 ostrzeżeń o adresie HTTP(S). Wersji chmurowej nie wdrażano.
- Wynik: zakończono lokalne wdrożenie.
