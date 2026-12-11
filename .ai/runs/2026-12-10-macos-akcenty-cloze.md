# Akcenty z klawiatury macOS w nauce

Data: 2026-12-10
Status: zakończono z ograniczeniem weryfikacji
Cel: naprawić wybór liter z akcentem po przytrzymaniu klawisza, zachowując poprawne liczenie pomyłek i dotychczasowe zasady edycji.
Specyfikacja: [luki i akcenty](../specs/implemented/2026-12-10-luki-wielowyrazowe-i-akcenty.md).
Ustalenie: dotychczasowa obsługa wejścia dopuszcza tylko dopisywanie i usuwanie na końcu, a zastąpienie litery jest odrzucane.
Działania: dopuszczono zastępowanie ostatniej litery wariantem akcentowanym i kompozycję, pozostawiając ograniczenia dla pozostałej edycji. Ocena cofa jedynie pomyłkę wynikłą z tymczasowej litery; rzeczywiste i wcześniejsze błędy pozostają.
Weryfikacja: kompilacja przeglądarki i systemu projektowego, 35 testów ekranu oraz ponowny test pięciu wariantów wejścia, w tym błędnego akcentu i wcześniejszej pomyłki. Zdarzenia macOS były symulowane w DOM; nie odtworzono fizycznego przytrzymania klawisza w Safari. Kontenera nie przebudowano.
