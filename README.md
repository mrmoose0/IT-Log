# IT Log — Registro Attività Giornaliere Multi-Utente

Applicazione web multi-utente per registrare, gestire e analizzare le attività IT giornaliere (supporto utente, installazione software, manutenzione e aggiornamento server, rete, sicurezza, hardware, automazione).

## Funzionalità principali

- **Multi-utente con spazi isolati**: ogni utente ha le proprie categorie, attività, report, consuntivi, modelli rapidi e obiettivi giornalieri separati.
- **Accesso flessibile**:
  - **Nome utente / Email + Password** (registrazione immediata integrata, password cifrate con `scrypt`).
  - **Google OAuth 2.0** (con PKCE).
  - **Microsoft Entra ID / Account Microsoft OAuth 2.0** (con PKCE).
- **Registrazione attività**: categorie IT personalizzabili, descrizione con suggerimenti recenti, note/riferimento ticket, data singola o intervallo di giorni (con esclusione opzionale dei weekend), durata tramite slider a scatti da `0,5` ore.
- **Gestione completa**: modifica, duplicazione rapida su oggi, cancellazione singola e multipla, ricerca e filtri per categoria/data/intervallo.
- **Report e Grafici**: distribuzione per categoria (grafico a ciambella), andamento temporale (grafico a barre impilate), tabelle per categoria e per data, esportazione CSV (compatibile Excel).
- **Calendario e Timer**: vista calendario mensile con carico giornaliero e cronometro live integrato.

## Avvio in locale (sviluppo / produzione)

```bash
npm install
npm run dev       # Sviluppo (Frontend Vite + API Node)
```

Oppure in modalità produzione:

```bash
npm run build:all
npm run start:prod
```

L'app sarà disponibile su `http://localhost:3001` (o `http://localhost:5173` in `dev`).

## Configurazione accesso Google e Microsoft (opzionale)

Copia `.env.example` in `.env` e inserisci le credenziali OAuth:

- **Google Cloud Console**: crea un ID client OAuth 2.0 (Applicazione Web) e aggiungi il Redirect URI `<APP_BASE_URL>/api/auth/google/callback`.
- **Microsoft Azure / Entra ID**: registra un'app (*App registrations*) e aggiungi il Redirect URI Web `<APP_BASE_URL>/api/auth/microsoft/callback`.

## Deploy con Docker su server Linux

```bash
docker compose up -d --build
```

I dati vengono salvati in modo persistente nel volume Docker `it_log_data` (`/app/data`).
