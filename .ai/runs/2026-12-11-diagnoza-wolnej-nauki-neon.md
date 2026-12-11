# Diagnoza wolnej nauki na Neon

- Data: 2026-12-11
- Status: zakończono diagnozę wstępną
- Cel: ustalić przyczynę około 10 sekund oczekiwania na nowe słowo.
- Specyfikacja: [Neon PostgreSQL](../specs/implemented/2026-12-11-neon-postgresql.md).
- Ustalenia: wcześniejsza migracja wskazuje region Neon w USA; domyślny region Cloud Run to Europa. Rzeczywiste opóźnienie i ścieżka użytkownika wymagają pomiaru.
- Kontrole: lokalne GET /api/today 1,73 s; GET /api/study/next 2,46 s; GET aktywnego ćwiczenia 0,66 s. Lokalny klient pg: połączenie 819 ms, pięć kolejnych SELECT 1: 126–130 ms. To pojedyncze pomiary z komputera, nie z Cloud Run.
- Analiza: tworzenie ćwiczenia wykonuje kilka etapów odczytu i zapisu; wybór może powtarzać pełny snapshot kolejki dla każdego kandydata bez gotowego ćwiczenia. Przejście do kolejnej pozycji odświeża też liczby przed utworzeniem przydziału.
- Ograniczenia: nie zmierzono rzeczywistego POST tworzącego przydział ani czasu odpowiedzi na ocenę; nie ustalono udziału poszczególnych etapów w zgłoszonych 10 s. CLI Neon nie uzyskał dostępu w piaskownicy; nie weryfikowano aktualnego regionu produkcji.
- Wynik: sieć i liczba zapytań są mocnymi kandydatami, ale bez pomiaru ścieżki użytkownika nie można wskazać wyłącznej przyczyny. Nie zmieniano aplikacji ani danych.
- Doprecyzowanie użytkownika: pogorszenie wystąpiło po przeniesieniu z bazy lokalnej do Neon. Przy przejściu między ćwiczeniami frontend kolejno zapisuje odpowiedź, odświeża przegląd i tworzy nowy przydział. Test na oddzielnej gałęzi nie został uruchomiony; plik tymczasowy usunięto.
