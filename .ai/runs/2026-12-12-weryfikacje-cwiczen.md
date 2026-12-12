# Weryfikacje ćwiczeń w administracji

- Data: 2026-12-12
- Status: zakończony
- Cel: dodać weryfikację dostępności i poprawności ćwiczeń z wynikami w administracji.
- Specyfikacja: [Weryfikacje ćwiczeń](../specs/implemented/2026-12-12-weryfikacje-cwiczen.md).
- Dodano kontrole dostępności znaczeń, automatycznej walidacji ćwiczeń i jakości zdań oraz tłumaczeń przez AI. Nie zmieniają zapisanych ćwiczeń ani validationRevision. AI uruchamiane jest partiami dopiero po kliknięciu; wynik pozostaje na stronie.
- Kompilacja obrazu i przeglądarki, testy logiki i interfejsu oraz kontrole GOV.UK przeszły. Test GOV.UK wymagał uruchomienia w kontenerze, ponieważ sandbox blokował lokalny port.
- Wdrożono lokalnie po sprawdzeniu braku aktywnych zleceń; interfejs i punkty odczytu odpowiadają z wnętrza kontenera. Nie uruchomiono płatnej kontroli AI na rzeczywistych danych; jej zachowanie sprawdzono przy zastąpionym API.
- Wizualna kontrola przeglądarki była niedostępna: host narzędzia przeglądarkowego nie odpowiadał. Interfejs zweryfikowano testami DOM.
