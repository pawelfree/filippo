# Odświeżanie ekranu Dzisiaj

Data: 2026-12-10
Status: zakończono
Cel: aktualizować dostępność powtórek na ekranie Dzisiaj o terminie FSRS, co 10 minut i po powrocie do karty, zgodnie ze [specyfikacją ekranu cloze](../specs/implemented/2026-12-10-odswiezanie-powtorek-cloze.md).
Działania: dodano trzy rodzaje odświeżania bez uruchamiania nauki; odczyty w tle nie czyszczą liczników, a starsze odpowiedzi nie nadpisują nowych.
Weryfikacja: kompilacja interfejsu i 7 testów ekranu, w tym zegary, powrót do karty i wyścig żądań. Nie uruchomiono serwera ani OpenAI.
