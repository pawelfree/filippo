# Usunięcie starych procesów

Data: 2026-12-17. Status: zmiany lokalne wykonane; kontrola integracyjna z bazą nieukończona.

Cel: usunąć niewykorzystywane procesy starego wykonywania zadań, zachowując kod współdzielony przez Cloud Tasks. Specyfikacja: [niezawodne zadania](../specs/2026-12-17-niezawodne-zadania-w-tle.md).

Usunięto stary cykl przygotowania ćwiczeń, jego dostawcę i nieużywany interfejs, stary restart zadań oraz nieużywany alias workera. Usunięto pętlę odpytywania OpenAI: kolejny odczyt realizuje następne zadanie. Zachowano używane przez Cloud Tasks metody wykonujące zadania i transakcyjny zapis ćwiczeń; zapis wymaga teraz aktywnego tokenu dzierżawy. Testy zachowań starego cyklu zastąpiono testami wybranych ścieżek workera chmurowego, a pozostałe testy dostosowano do jawnego wywołania workera i wymaganej konfiguracji.

Kontrole: kompilacja TypeScript bez emisji zakończona pomyślnie; 19 testów jednostkowych oraz dwa testy generatora przeszły. Integracyjne testy kolejki z oddzielną bazą Neon nie uruchomiły się z powodu błędu DNS `ENOTFOUND` dla endpointu testowego; 3 testy niewymagające bazy w tym zestawie przeszły. Nie wykonano wdrożenia ani testu na GCP. Przed potwierdzeniem całości wymagane jest wykonanie pełnego zestawu z dostępem do odizolowanej bazy i kontrola rzeczywistego workera.

Aktualizacja: po przyznaniu dostępu sieciowego testy z odizolowaną bazą oraz pełny zestaw przeszły; szczegóły w [dzienniku ponownych testów](2026-12-17-ponowne-testy-chmury.md).
