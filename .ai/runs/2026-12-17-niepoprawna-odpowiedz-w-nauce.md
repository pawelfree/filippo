# Niepoprawna odpowiedź w nauce

Data: 2026-12-17
Status: zakończony częściowo

Cel: ustalić przyczynę odrzucenia odpowiedzi oraz odblokować naukę bez utraty zapisanej lokalnie odpowiedzi. [Specyfikacja](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).

Działania: sprawdzono komunikat, walidację i mechanizm oczekującej odpowiedzi. Komunikat może oznaczać niezgodność kilku pól, dlatego bez danych żądania nie ustalono przyczyny. Dostęp do przeglądarki użytkownika jest niedostępny; użytkownik został zapytany o przycisk i urządzenie.

Dalsza diagnoza: użytkownik zgłosił ten sam problem na iPhonie i Androidzie, a dostępny jest tylko przycisk ponawiania. Kontrolowany test serwera potwierdził identyczne HTTP 400 i ten sam tekst dla ośmiu różnych niepoprawnych pól. Test bieżącego interfejsu przechodzi i pokazuje przycisk odrzucania; nie odtwarza rzeczywistego ekranu użytkownika. Odczytano wyłącznie techniczne metadane ćwiczeń; serwer odrzuca tę klasę żądania przed zapisem, dlatego nie ma odrzuconych danych w bazie. Nie ma dostępnych poświadczeń logów GCP ani dostępu do stanu przeglądarki telefonu.

Wynik: ustalono etap błędu i przyczynę bezskutecznego ponawiania; konkretne pole i powód braku przycisku pozostają nieustalone bez danych odrzuconego żądania albo odtworzenia na urządzeniu. Żadnej odpowiedzi ani danych nauki nie zmieniano.

2026-12-17: Przy dalszej diagnozie odtworzono przyczynę: parser JSON dodany dla zdjęć uniemożliwiał Nestowi podłączenie parsera globalnego. Zapis odpowiedzi trafiał do serwera bez treści. Szczegóły i poprawka: [parser JSON](2026-12-17-parser-json.md).
