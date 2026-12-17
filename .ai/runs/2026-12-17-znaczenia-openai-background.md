# Generowanie znaczeń w tle OpenAI

- Data: 2026-12-17
- Status: zakończony
- Cel: uruchamiać generowanie znaczeń w tle OpenAI i wznawiać odbiór wyników.
- Specyfikacja: [generowanie znaczeń w tle OpenAI](../specs/implemented/2026-12-17-generowanie-znaczen-openai-background.md).
- Działania: dodano background Responses API, utrwalenie identyfikatora, dzierżawy zadań, wznawianie odczytu, migrację i ochronę transakcyjnego zapisu propozycji.
- Testy: `npm test` — 218 testów; `npm run build`; testy docelowe wznawiania i walidacji na odizolowanej gałęzi Neon po końcowych zmianach — zaliczone. W testach OpenAI użyto atrap.
- Decyzje: urwane zadanie bez zapisanego identyfikatora wymaga ponowienia; chwilowe błędy odczytu z identyfikatorem są ponawiane bez nowego zlecenia. Wymaga migracji przed wdrożeniem, zgodnie z istniejącym workflow.
- Ograniczenia: przy skalowaniu Cloud Run do zera wznowienie odczytu wymaga ponownego uruchomienia instancji; nie zmieniano konfiguracji GCP ani nie wykonywano rzeczywistego wywołania OpenAI.
- Wynik: zmiany gotowe w repozytorium; nie wdrażano ich do GCP.
