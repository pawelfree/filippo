# Dalsza diagnoza opóźnień nauki

- Data: 2026-12-12
- Status: zakończono pomiar
- Cel: sprawdzić, dlaczego lokalna aplikacja nadal wolno przechodzi między ćwiczeniami po wdrożeniu optymalizacji.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [przebudowa przepływu](2026-12-12-przebudowa-przeplywu-nauki.md): 4,75 s w izolowanym pomiarze testowym, cel poniżej 1 s nieosiągnięty.
- Kontrole: działający lokalny `/api/study/overview` HTTP 200 w 0,80 s. Na tych samych danych `selectForCloze(1, 'all', true)` wykonał siedem zapytań i trwał 1,77 s, a w kolejnym pomiarze 1,41 s na początku oraz 0,90 s przy ogrzanych połączeniach. Pojedyncze `SELECT 1` po rozgrzaniu trwały 126–130 ms.
- Pomiar równoległości: cztery równoległe `SELECT 1` zajęły 1,25 s przy otwieraniu połączeń i 0,26 s po ich rozgrzaniu. Opóźnienie obejmuje sieć i sterownik; pomiar nie rozdziela ich wpływu ani nie mierzy zapisu rzeczywistej odpowiedzi.
- Działania: sprawdzono działający kontener oraz kod wyboru; wykonano diagnostyczne odczyty bez zapisywania postępu i usunięto tymczasowy skrypt. Nie wdrażano zmian.
- Wynik: sieć do Neon w `us-east-2`, inicjowanie połączeń i kilka etapów zapytań składają się na odczuwalne opóźnienie. Odczyt wyboru zajmuje nawet około 1–2 s, a poprzedni pomiar zapisu wraz z następnym ćwiczeniem wyniósł 4,75 s na oddzielnej gałęzi. Cel poniżej 1 s pozostaje niespełniony.
