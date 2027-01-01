# Przyciski podobnych propozycji

Data: 2027-01-01
Status: zakończony

Cel: usunąć „Pozostaw bez zmian” i umieścić „Zapisz mimo podobieństwa” po przyciskach zapisu i odrzucenia w nagłówku propozycji.

Kontekst: [specyfikacja importu znaczeń](../specs/implemented/2026-10-25-lexical-sense-import.md) wymaga jawnego potwierdzenia podobnego znaczenia.

Działania: usunięto przycisk pozostawienia, przeniesiono potwierdzenie do nagłówka i dodano zawijanie przy wąskim układzie. Przycisk pozostaje ukryty do wykrycia podobieństwa i jest blokowany podczas zapisu.

Weryfikacja: kompilacja przeglądarki i stylów przebiegła pomyślnie; test potwierdzenia i istniejące testy kart przeszły, podobnie oba testy systemu GOV.UK. Sprawdzono stronę w Safari z przykładowymi danymi i przy powiększeniu; zapis testowy był symulowany. Test GOV.UK wymagał uruchomienia poza sandboxem ze względu na lokalny serwer.

Wynik: zmiana ukończona lokalnie, bez wdrożenia. Nierozwiązanych kwestii brak.
