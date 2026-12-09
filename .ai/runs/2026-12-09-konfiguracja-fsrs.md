# Konfiguracja FSRS w administracji

Data: 2026-12-09
Status: zakończono

Cel: umożliwić przegląd i zmianę parametrów FSRS w administracji.
Powiązana specyfikacja: [architektura aplikacji](../specs/2026-12-09-aplikacja-nauki-architektura.md).

Działania: dodano formularz parametrów, odczyt faktycznej konfiguracji biblioteki i endpoint zapisu wersjonowanej konfiguracji. Formularz informuje, że już zapisane terminy nie są przeliczane. Zmiana zachowuje dotychczasowe dane nauki.

Kontrole: kompilacja oraz 91 testów, w tym zapis i odczyt przez API na osobnej bazie, walidacja błędów i działanie formularza. Przeglądarka załadowała stronę; działający wcześniej serwer nie udostępnia jeszcze nowego API i wymaga restartu. Nie zmieniano konfiguracji użytkownika.

Wynik: ekran dostępny w administracji po ponownym uruchomieniu serwera.
