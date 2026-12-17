# Naprawa importu zdjęć

Data: 2026-12-17
Status: zakończony

Cel: przekazać rozpoznane pozycje bez dodatkowych decyzji do sprawdzenia bazy, pominąć istniejące hasła i usuwać rodzajniki z włoskich rzeczowników. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

Działania: po zmianie instrukcji użytkownika zrezygnowano z wcześniej planowanych decyzji i ponawiania. Skill rozpoznaje język i usuwa rodzajniki przy rzeczownikach; włoskie pozycje trafiają bezpośrednio do sprawdzenia, polskie do przygotowania włoskich odpowiedników. Wartości nierozpoznane nie zatrzymują pozostałych; znalezione w bazie są pomijane. Usunięto formularz decyzji i ograniczono powtórzenia w partii.

Diagnoza: na zrzucie etap przygotowania odpowiedników zwrócił komunikat walidacyjny, ale brak oryginalnego żądania nie pozwala ustalić, jakie jego dane spowodowały odrzucenie. Usunięto konieczność tego etapu dla włoskich pozycji. Testy z atrapami sprawdzają ten scenariusz, duplikaty oraz ścieżkę polskich wejść. Build i testy docelowe przeszły; pełny zestaw: 211 testów zaliczonych (z dostępem do testowej bazy).

Wynik: poprawka gotowa lokalnie. Jakość odczytu rzeczywistych zdjęć nie została zweryfikowana. Rozpoznanie pozostaje żądaniem oczekującym w otwartej stronie, nie zadaniem działającym w tle; użytkownik został o tym poinformowany.
