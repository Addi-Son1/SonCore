# SonCore Mobile

Fernbedienung für SonCore (lokaler KI-Coding-Host) als installierbare
Handy-App (PWA), im Holo-V3-Look der Desktop-Oberfläche.

- Verbindet sich über Tailscale mit SonCore.Host (PhoneApi), siehe `api.js`.
  Ohne gespeicherte Verbindung läuft eine lokale Demo-Simulation.
- Die Verbindung (Host-Adresse + Token) lässt sich entweder per QR-Code
  scannen oder als Link einfügen, unter "⚙ Verbindung zum PC einrichten".
- Live: https://addi-son1.github.io/SonCore/

## Drittanbieter-Code
- `qr-scanner.min.js` / `qr-scanner-worker.min.js`: [nimiq/qr-scanner](https://github.com/nimiq/qr-scanner)
  v1.4.2, MIT-Lizenz, unverändert von cdnjs übernommen (für das QR-Scannen
  der Verbindung).
