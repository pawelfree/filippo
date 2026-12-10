# Odświeżanie statusu generowania

Data: 2026-12-10
Status: zakończono
Cel: automatycznie odświeżać dwa komponenty statusu generowania w administracji, bez przeładowania strony i zakłócania innych działań.
Działania: oba komponenty odczytują stan co 10 sekund, gdy karta jest widoczna, i po powrocie do niej. Zachowano filtry oraz fokus przy aktualizacji, pominięto przebudowę niezmienionych danych i zachowano ochronę przed nakładaniem żądań. Przywracany jest widok po przejściowym błędzie odczytu.
Weryfikacja: kompilacja interfejsu i 11 testów statusu generowania, w tym widoczność karty, odświeżanie i odzyskanie po błędzie; serwera ani OpenAI nie uruchamiano.
