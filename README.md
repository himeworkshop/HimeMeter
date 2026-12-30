# Hime Meter

[Open the dashboard](https://himeworkshop.github.io/HimeMeter/) · [Download the standalone viewer](https://github.com/himeworkshop/HimeMeter/archive/refs/heads/portable.zip)

Hime Meter shows hourly Codex token usage, model breakdowns and estimated API costs. The dashboard supports daily, weekly and monthly views in Hong Kong time.

On a phone, scan the private pairing code from the Windows companion and tap **解鎖**. On a computer, paste the key from **配對與解鎖**. To use the standalone viewer, unzip the download and open `HimeMeter.html` in a modern desktop browser. It needs an internet connection and asks for the key each time.

The viewer is public. The snapshot on the `snapshots` branch is encrypted locally with AES-256-GCM. Only a paired browser can display the charts. The browser can remember a non-extractable decryption key on a trusted device when explicitly requested. Use the lock button to forget it.

Commit timestamps and the size of the encrypted file are public. Keep the pairing QR code and key private. Exported CSV and JSON files contain readable statistics.
