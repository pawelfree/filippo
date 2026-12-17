# Rozpoznawanie zdjęć w tle bez zapisu zdjęć

Data: 2026-12-17
Status: zakończony częściowo

Cel: rozpoznawać zdjęcia niezależnie od strony, nie zapisując zdjęć w bazie i nie utrzymując stałej instancji. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).

Decyzja: OpenAI Responses API przyjmuje zdjęcie do zadania background; aplikacja może przechowywać jego identyfikator i pobierać wynik. Aplikacja nie przechowuje zdjęcia. Jak inne obecne workery, przy skalowaniu do zera może czekać do kolejnego uruchomienia aplikacji.

Działania: dodano przyjmowanie zdjęć przez OpenAI Background API z `store: false`, zapis jedynie identyfikatora odpowiedzi, worker pobierający wyniki i przekazujący brakujące hasła do kolejki znaczeń oraz rejestr w administracji. Przygotowano migrację bez kolumny zdjęcia; żadnej migracji nie wykonano poza testową bazą. Nie dodano ani nie zmieniono zasobów GCP.

Kontrole: build, pełne 213 testów i ukierunkowane testy bazy, interfejsu oraz odczytu identyfikatora OpenAI. Model był zastąpiony atrapą; rzeczywiste zdjęcie i przeglądarka nie zostały sprawdzone.

Ograniczenia: odbiór wyniku wymaga działającej instancji. Cloud Run może ją zatrzymać, a OpenAI przy `store: false` przechowuje wynik tymczasowo, więc po długiej przerwie wynik może wygasnąć. Bez mechanizmu wybudzającego aplikację pełne dokończenie bez użytkownika nie jest zagwarantowane. Zmiany lokalne wymagają migracji i wdrożenia; specyfikacja pozostaje aktywna.
