# Automatyczna i wznawialna weryfikacja ćwiczeń

Status: active
Created: 2026-12-18

## Problem
Ocena i poprawa jakości ćwiczeń wymagają ręcznego uruchomienia. Synchroniczne odpowiedzi OpenAI mogą zostać utracone po przerwaniu połączenia, nawet jeśli usługa ukończyła pracę.

## Zachowanie
Oceny identyfikują ćwiczenia krótkimi numerami pozycji w paczce. Aplikacja sprawdza kompletność i unikalność pozycji przed zapisem. Niepoprawną odpowiedź ponawia maksymalnie dwukrotnie, zachowując trwały stan każdego wywołania. Historia weryfikacji pokazuje, czy zadanie uruchomiono ręcznie, automatycznie, czy jego pochodzenie jest nieznane.
Po zakończeniu generowania, gdy nie ma oczekujących ani wykonywanych zadań w kolejce ćwiczeń na żądanie, kolejce ćwiczeń w tle i skanie generowania, aplikacja uruchamia jedną weryfikację, jeżeli są niesprawdzone ćwiczenia. Aktywna weryfikacja obsługuje także ćwiczenia dodane podczas jej działania. Powtórne dostarczenie i równoczesne zakończenie zadań nie tworzą drugiej aktywnej weryfikacji.

Każde ćwiczenie przechodzi automatyczną ocenę AI. Wynik poprawny jest zapisywany jako zaakceptowany; administracja nie pokazuje listy ani licznika zaakceptowanych ćwiczeń. Przy wyniku problematycznym lub niepewnym AI próbuje poprawić ćwiczenie i ponownie ocenia poprawkę. Maksymalnie trzy próby dotyczą jednego ćwiczenia. Po ich wyczerpaniu niepoprawione ćwiczenie pojawia się w osobnej sekcji administracji, z wyjaśnieniem i dostępnymi decyzjami użytkownika. Ćwiczenie aktualnie przydzielone do nauki czeka na zakończenie przydziału.

Ocena, poprawa i ocena poprawki są osobnymi operacjami OpenAI w trybie background. Stan obejmuje bieżącą pracę, wersję danych, liczbę prób i identyfikatory oraz odebrane wyniki poszczególnych operacji. Po ponowieniu dostarczenia albo restarcie odczyt jest wznawiany po identyfikatorze, bez ponownego zlecania. Wynik i oznaczenie zakończenia kroku zapisuje ta sama transakcja, która sprawdza aktualną dzierżawę, treść ćwiczenia i jego przydział. Próba poprawy jest liczona i utrwalana jednocześnie ze stanem kroku.

Jeżeli przerwanie nastąpi po rozpoczęciu wywołania, ale przed zapisaniem identyfikatora, zadanie kończy się widocznym błędem bez automatycznego ponowienia wywołania. Niedostępny wynik lub przekroczenie czasu oczekiwania również kończy się błędem. Chwilowe błędy odczytu wyniku są ponawiane; uszkodzony stan nie jest traktowany jako nowe zadanie. Zatrzymanie oczekującej pracy zachowuje identyfikator do zakończenia bieżącego kroku.

## Zakres i kryteria akceptacji
- [x] Krótkie pozycje, ścisła walidacja i maksymalnie dwa trwałe ponowienia niepoprawnej oceny.
- [x] Pochodzenie ręczne lub automatyczne jest trwale zapisywane i widoczne w historii; stare zadania mają nieznane pochodzenie.
- [x] Trzy etapy OpenAI działają w tle, zapisują stan i wznawiają odbiór po identyfikatorze; test obejmuje cały cykl bez podwójnego zliczania poprawy.
- [x] Zapis odpowiedzi i poprawki jest chroniony dzierżawą i kontrolą wersji; utrata identyfikatora przed zapisem nie uruchamia ponownie żądania.
- [x] Opróżnienie obu kolejek generowania planuje weryfikację; testy obejmują ponowne i równoczesne dostarczenie.
- [x] Poprawne według AI ćwiczenia nie są osobno pokazywane; niepoprawione po próbach znajdują się w osobnej sekcji administracji.
- [x] Build, testy aplikacji, w tym testy odizolowanej bazy i design systemu, przechodzą.
- [ ] Weryfikacja wizualna administracji i kontrola rzeczywistego OpenAI oraz Cloud Tasks na odizolowanym środowisku.

## Wdrożenie i ograniczenia
Migracja `20261218120000_verification_checkpoint` dodaje pole stanu do `VerificationJob` i musi zostać zastosowana przed uruchomieniem nowej wersji. Ręczne endpointy oceny i poprawy zwracają teraz zadanie w tle zamiast synchronicznego wyniku; istniejące zatrzymywanie, ręczna akceptacja i usuwanie pozostają dostępne. Weryfikacja na prawdziwym Cloud Run i rzeczywistym OpenAI nie została wykonana.

Zmiana pochodzenia wymaga także migracji `20261218210000_verification_origin`. Wcześniejsze zadania zachowują nieznane pochodzenie. Dotychczasowe oczekujące zapytania są wznawiane w pierwotnym formacie. [Dziennik zmiany](../runs/2026-12-18-weryfikacja-pochodzenie-i-ponowienia.md).

## Pytania otwarte
Brak pytań blokujących implementację. [Dziennik](../runs/2026-12-18-automatyczna-weryfikacja-po-generowaniu.md); powiązana [specyfikacja zadań](2026-12-17-niezawodne-zadania-w-tle.md).
