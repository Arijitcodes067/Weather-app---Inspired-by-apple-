# Skyline Weather

A responsive weather dashboard inspired by the iPhone Weather app, built with HTML, CSS and vanilla JavaScript.

[Open the live app](https://skyline-weather-arijit.vercel.app)

## Features

- **Current weather** with a manual refresh button and automatic updates every five minutes while the tab is visible.
- **City search** with autocomplete, plus a current-location option on browsers that support geolocation.
- **24-hour and 10-day forecasts** with temperature, precipitation chance and weather conditions.
- **Weather details** including feels-like temperature, wind, humidity, UV index, sunrise and sunset.
- **Animated sky effects** for sun, rain, snow and clouds. Use the **Sky effect** menu to preview them, or leave it on **Live conditions**. Animations respect your device’s reduced-motion setting.
- **Forecast assistant** for questions such as “Will it rain today?” and “When is a good time for a walk?” Common questions get answers directly from the forecast. When a supported browser’s on-device language model is ready, it can also generate a natural-language answer.
- **Celsius and Fahrenheit**, with your last selected city and unit remembered in your browser.

## Run locally

The app has no build step or package dependencies. Clone the repository and serve its root directory with a local HTTP server. For example, with Python 3 installed:

```bash
git clone https://github.com/Arijitcodes067/Weather-app---Inspired-by-apple-.git
cd Weather-app---Inspired-by-apple-
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). An internet connection is required for live weather and city search.

## Project files

| File | What it does |
| --- | --- |
| `index.html` | Page structure, city search, forecast panels and assistant controls |
| `style.css` | Responsive layout, embedded background image and sky animations |
| `app.js` | API requests, forecast rendering, refresh, preferences and assistant logic |

## Data and hosting

Forecasts and city search use [Open-Meteo](https://open-meteo.com/). This app does not require an API key. The production site is deployed on Vercel from the `main` branch.
