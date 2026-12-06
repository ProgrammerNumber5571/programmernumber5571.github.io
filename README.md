# Backrooms — online catalogue for a vinyl record shop in Baku

Backrooms is a small record shop in Baku that had no online presence. I built its first website: an online catalogue where customers can browse the records in stock, see prices and listen to track previews. Online checkout is not connected yet, so records cannot be bought through the site.

**Live site:** https://programmernumber5571.github.io/

## What it does

- Catalogue of 100+ records (vinyl, CD and cassette), with format tabs and browsing by genre
- Album and artist pages, search and favourites
- Sign-up and log-in
- Audio previews of tracks
- Interface in English, Russian and Azerbaijani
- Mobile layout, plus Capacitor projects for Android and iOS

## The hardest part

Structuring the catalogue data. Every record has a format, genre, artist, cover and tracklist, and the catalogue had to be described so that more than a hundred records could be browsed and filtered by genre. It taught me to plan the data and understand what the client actually needs before writing any interface code.

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS
- **Accounts and favourites:** Firebase
- **Images:** Cloudinary
- **Mobile apps:** Capacitor (Android, iOS)
- **Deployment:** GitHub Actions → GitHub Pages

## Run it locally

```bash
npm install
npm run dev
```
