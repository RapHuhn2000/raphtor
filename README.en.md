<div align="center">

<img src="docs/logo.png" width="110" alt="Raphtor">

# Raphtor

**Your own browser. Fast, dark and with everything you need.**

[![Download](https://img.shields.io/badge/Download-Windows-7c5cff?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe)
[![Website](https://img.shields.io/badge/Website-visit-2b2b36?style=for-the-badge)](https://raphuhn2000.github.io/raphtor/en/)
[![License](https://img.shields.io/badge/License-MIT-2b2b36?style=for-the-badge)](LICENSE)

[Deutsch](README.md) · English

<img src="docs/startseite.png" alt="The Raphtor start page" width="860">

</div>

## Why Raphtor?

A browser that looks the way you want and handles a lot that normally needs extensions. Built on Chromium, so it feels familiar, but tidy, dark and free of ads. The interface is currently in German.

| | |
|---|---|
| 🌙 **Always dark** | Every page is darkened, even without its own dark theme. A start page with clock, search and tiles. |
| 🛡️ **Ads gone** | DNS ad blocker (AdGuard, Control D or your own Pi-hole), extra filter lists, automatic cookie-banner removal and no YouTube ads. |
| 🔑 **Password manager** | Encrypted (AES-256), with autofill and saving right on the page. |
| ✏️ **Edit PDFs** | Open a PDF, click "PDF bearbeiten" and change text like in Word: font, size, bold, italic, color, new text. |
| ⚡ **Snappy** | New tabs open instantly, inactive tabs sleep to save memory. |
| 🔒 **More protection** | Phishing warning, warning for unencrypted sites, tracking parameters stripped from addresses. |
| 👥 **Profiles & private** | Several profiles side by side and a private window that saves nothing. |
| 🏠 **At home on your network** | Open your router, NAS, Proxmox or Pi-hole with a self-made certificate. Raphtor asks once and remembers. |

<div align="center">
<img src="docs/pdf-editor.png" alt="PDF editor with a ribbon" width="860">
<br><sub>The PDF editor with a ribbon like in Word</sub>
<br><br>
<img src="docs/einstellungen.png" alt="Settings" width="860">
<br><sub>Settings: ad blocker, appearance, privacy</sub>
</div>

## 🧩 Add-ons

Raphtor can be extended with add-ons (version 0.3.16 and later). In the browser: **⋮ → Add-Ons → Installieren**. They are loaded from the [addons](addons) folder and every file is verified with a checksum.

| Add-on | What it does |
|---|---|
| **[Raphtor Speed Dial](addons/speeddial)** | New start page: large tiles in groups, custom images and colours, press-and-hold to reorder, custom background, export and import. |

## Install

1. [**Download Raphtor-Setup.exe**](https://github.com/RapHuhn2000/raphtor/releases/latest/download/Raphtor-Setup.exe) (all versions under [Releases](https://github.com/RapHuhn2000/raphtor/releases)).
2. Run the installer and follow the steps.
3. Done. Raphtor tells you about updates itself.

> Windows may show "Windows protected your PC" because the installer is not signed.
> Click **More info → Run anyway**.

## Feedback

Found a bug or have an idea? [Report a bug](https://github.com/RapHuhn2000/raphtor/issues/new?template=bug.yml) · [Suggest an idea](https://github.com/RapHuhn2000/raphtor/issues/new?template=idea.yml)

## Also for Android

The [Raphtor Mobile Browser](https://github.com/RapHuhn2000/raphtor-handybrowser) is available for Android, with password sync to your PC.

## Build it yourself

```
npm install
npm start
```

## License

MIT, Copyright (c) 2026 RapHuhn2000. See [LICENSE](LICENSE). Includes Electron and Chromium (their own licenses).
