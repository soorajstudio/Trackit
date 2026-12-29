# Trackit

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Storage-LocalStorage-6366F1?style=flat-square" alt="LocalStorage" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-10B981?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License" />
</p>

**Trackit** (*Make time for what matters.*) is a lightweight, zero-dependency personal reminder and live countdown tracker built with pure HTML5, CSS3, and Vanilla JavaScript. Track manga chapters, anime episodes, game rewards, daily tasks, office deadlines, movie releases, and birthdays with smart category-aware forms and local browser persistence.

---

## ✨ Features

- 🔐 **Built-in Login Gate** - Client-side authentication screen with password visibility toggle, live local clock, session persistence, and one-click logout.
- ⏱️ **Live Real-Time Countdowns** - Second-by-second countdown clocks (`Days`, `Hours`, `Mins`, `Secs`) with grouped entity cards and nearest-event sorting.
- 🧠 **Smart Category-Aware Forms** - Tailored input flows for **Manga**, **Anime**, **Games** (with customizable reward/event chips), **Daily things**, **Movies** (OTT/Trailer/Theatre), **Office**, and **Birthdays**.
- 🔁 **Flexible Recurrence Engine** - Supports Once, Daily, Weekly, Bi-weekly, Monthly, Yearly, and custom repeat intervals, plus anytime (no-due-date) tasks.
- 🗂️ **Custom Categories & Presets** - Add, edit, and organize categories, subcategories, series release periods, and game event tags.
- 🗑️ **Recycle Bin** - Soft-delete reminders with one-click restore or permanent purge.
- 💾 **Timestamped Backup, Restore & PDF Report** - Export JSON backups (`Trackit-b-YYYY-MM-DD_HH-MM-SS.json`), merge or replace from JSON, and print/export a formatted PDF report.

---

## 🛠️ Tech Stack

- **Frontend**: HTML5, CSS3 (Grid, `@starting-style` modal transitions, `base-select` picker styling), Vanilla JavaScript (ES6+)
- **Persistence**: Browser `localStorage` (`remember.v1` for data, `remember.auth` for session)
- **Assets**: Self-hosted `DM Sans` & `Newsreader` WOFF2 fonts, inline SVG `<symbol>` icon sprite, and local WebP artwork

---

## 📁 Project Structure

```text
Trackit/
├── index.html                    # App markup, login gate, state & reminder logic
├── styles.css                    # Light-mode UI, responsive layout & modal styling
├── README.md
└── assets/
    ├── alpine-lake.webp          # Login screen background artwork
    ├── bell.svg                  # Brand & favicon icon
    ├── dm-sans.woff2             # Primary UI font
    ├── dm-sans-LICENSE.txt
    ├── newsreader-italic.woff2   # Editorial accent font
    └── newsreader-LICENSE.txt
```

---

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone https://github.com/soorajstudio/Trackit.git
cd Trackit
```

### 2. Run the app
No build step or package installation is required—open `index.html` directly in any modern browser, or serve it with any static file server:
```bash
python -m http.server 8000
```
Then open [http://localhost:8000](http://localhost:8000) in your browser.

### 3. Default Login
- **Username**: `sooraj`
- **Password**: `122333`

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

Developed with ❤️ by [Sooraj Studio](https://github.com/soorajstudio).
