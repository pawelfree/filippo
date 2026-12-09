# Uzupełnianie ćwiczeń

Data: 2026-12-10
Status: zakończono lokalnie
Cel: [uzupełnić częściowe zestawy i walidować cele](../specs/archive/2026-12-10-uzupelnianie-cwiczen.md).

Działania: zaktualizowano reguły generowania i prompt; worker wyszukuje znaczenia z mniej niż czterema poprawnymi ćwiczeniami oraz przekazuje generatorowi istniejące pozycje. Zapis zachowuje stare rekordy, sprawdza duplikaty, uzupełnia tylko braki i ponawia błędy przy następnym cyklu. Aspekty oraz przypadki są sprawdzane względem przypisanego wariantu; pojedynczy niepoprawny wynik nie odrzuca poprawnych wyników paczki.

Kontrole: kompilacja, 120/120 testów; częściowe wyniki, zachowanie danych, powtórzenie, jednoczesny zapis, błędne identyfikatory oraz zachowanie wcześniejszego błędnego rekordu. Dane użytkownika sprawdzono tylko do odczytu: 10 znaczeń z 1–3 ćwiczeniami, w tym jeden zapis nieprzechodzący nowej walidacji. Nie uruchomiono aplikacji ani portu 3000 i nie wysłano żądania do OpenAI.

Wynik: po ponownym uruchomieniu aplikacja automatycznie rozpocznie uzupełnianie; rzeczywisty wynik generowania nie został jeszcze zweryfikowany.

Korekta 2026-12-10: na polecenie użytkownika wycofano automatyczne uzupełnianie; szczegóły w [korekcie](2026-12-10-wycofanie-uzupelniania.md).
