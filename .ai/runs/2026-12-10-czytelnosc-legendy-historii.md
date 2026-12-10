# Czytelność legendy historii

Data: 2026-12-10
Status: zakończono
Cel: usunąć ciemne tło elementów legendy, zachowując wskazywanie myszy i klawiatury.
Przyczyna: ogólny styl przycisków panelu ma wyższą specyficzność niż reguła legendy i nadpisuje jej tło oraz kolor tekstu.
Działania: zwiększono specyficzność stylu legendy, przywracając przezroczyste tło, kolor tekstu i odstępy; zachowano działanie myszą i klawiaturą.
Weryfikacja: kompilacja design systemu, testy widoku i sprawdzenie tokenów przeszły; test widoku odczytuje obliczony kolor tła przy obu rzeczywistych arkuszach stylów.
