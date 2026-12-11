# Ostrzeżenie Node.js w GitHub Actions

- Data: 2026-12-11
- Status: zakończono lokalnie
- Cel: usunąć ostrzeżenia GitHub Actions o akcjach używających Node.js 20.
- Przyczyna: adnotacje wskazały `actions/checkout` v4 oraz `actions/setup-node` v4, które deklarują Node.js 20 mimo ustawienia Node.js 24 dla aplikacji.
- Działania: zaktualizowano obie akcje do wersji v6 przypiętych do sprawdzonych identyfikatorów commitów. Potwierdzono w metadanych GitHub, że obie oraz pozostałe używane akcje deklarują `node24`.
- Kontrole: przed zmianą test regresyjny wykazał stare wersje; po zmianie 7/7 testów workflow i wdrożenia przeszło. Wynik w GitHub Actions będzie można zweryfikować po wypchnięciu zmiany.
- Wynik: ostrzeżenie Node.js naprawiono w lokalnym workflow; konfiguracji GCP nie zmieniano.
