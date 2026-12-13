"use strict";

const $ = id => document.getElementById(id);
const defaultCity = {name:"Shimla", admin1:"Himachal Pradesh", country:"India", latitude:31.1048, longitude:77.1734};
const saved = key => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};
let city = saved("skyline-city") || defaultCity;
let unit = saved("skyline-unit") === "f" ? "f" : "c";
let forecast;
let currentRequest;
let searchRequest;
let searchTimer;
let loadedAt = 0;
let dataSource = "";
const status = message => { $("status").textContent = message; };
const display = (value, suffix = "") => Number.isFinite(value) ? Math.round(value) + suffix : "—";
const temp = value => display(Number.isFinite(value) && unit === "f" ? value * 1.8 + 32 : value, "°");
const localDate = value => new Date(value.length === 10 ? value + "T00:00:00Z" : value + "Z");
const dateText = (value, options) => localDate(value).toLocaleDateString("en-GB", {...options,timeZone:"UTC"});
const timeText = value => value ? localDate(value).toLocaleTimeString("en-US", {hour:"numeric",minute:"2-digit",timeZone:"UTC"}) : "—";
const condition = (code, day = true) => {
  if (!Number.isFinite(code)) return ["—","Conditions unavailable",true];
  if (code === 0) return day ? ["☀","Clear",false] : ["☾","Clear night",true];
  if (code <= 2) return [day ? "⛅" : "☁","Partly cloudy",!day];
  if (code === 3) return ["☁","Overcast",true];
  if (code <= 48) return ["≋","Fog",true];
  if ([56,57,66,67].includes(code)) return ["☂","Freezing precipitation",true];
  if (code >= 95) return ["ϟ","Thunderstorms",false];
  if ([71,73,75,77,85,86].includes(code)) return ["❄","Snow",true];
  return ["☂",code <= 57 ? "Drizzle" : code >= 80 ? "Rain showers" : "Rain",true];
};
function icon(code, day) {
  const [glyph, label, cool] = condition(code, day);
  return '<span class="weather-icon ' + (cool ? "cool" : "") + '" role="img" aria-label="' + label + '">' + glyph + "</span>";
}
function render() {
  $("c").setAttribute("aria-pressed", unit === "c");
  $("f").setAttribute("aria-pressed", unit === "f");
  $("city").textContent = city.name;
  $("region").textContent = [city.admin1,city.country].filter(Boolean).join(", ") || "Local forecast";
  if (!forecast) return;

  const {current, hourly, daily} = forecast;
  const start = Math.max(0, hourly.time.indexOf(current.time.slice(0,13) + ":00"));
  const [,label] = condition(current.weather_code, current.is_day === 1);
  $("temp").textContent = temp(current.temperature_2m);
  $("condition").textContent = label;
  $("range").textContent = "High " + temp(daily.temperature_2m_max[0]) + "  ·  Low " + temp(daily.temperature_2m_min[0]);
  $("day").textContent = dateText(current.time,{weekday:"long"});
  $("date").textContent = dateText(current.time,{day:"numeric",month:"long"});
  document.querySelector(".hero").classList.toggle("night",current.is_day === 0);
  document.querySelector(".hero").classList.toggle("wet",current.weather_code >= 51);
  renderSky();
  updateBrief();
  $("hours").innerHTML = hourly.time.slice(start,start + 24).map((time,offset) => {
    const i = start + offset;
    const chance = hourly.precipitation_probability[i];
    return '<div class="hour"><time>' + (offset ? timeText(time).replace(":00","") : "Now") + '</time>' +
      icon(offset ? hourly.weather_code[i] : current.weather_code, Boolean(offset ? hourly.is_day[i] : current.is_day)) +
      '<strong>' + temp(offset ? hourly.temperature_2m[i] : current.temperature_2m) + '</strong><small>' +
      (chance > 0 ? display(chance,"%") : "") + '</small></div>';
  }).join("");
  const mins = daily.temperature_2m_min.filter(Number.isFinite);
  const maxs = daily.temperature_2m_max.filter(Number.isFinite);
  const base = Math.min(...mins);
  const span = Math.max(1, Math.max(...maxs) - base);
  $("days").innerHTML = daily.time.map((date,i) => {
    const min = daily.temperature_2m_min[i], max = daily.temperature_2m_max[i];
    const bar = Number.isFinite(min) && Number.isFinite(max)
      ? '<span class="fill" style="left:' + (min-base)/span*100 + '%;width:' + Math.max(1,(max-min)/span*100) + '%"></span>' : "";
    return '<div class="day"><strong>' + (i === 0 ? "Today" : dateText(date,{weekday:"short"})) + '</strong>' +
      icon(daily.weather_code[i]) + '<span class="low">' + temp(min) + '</span><span class="track" aria-hidden="true">' +
      bar + '</span><span class="high">' + temp(max) + '</span></div>';
  }).join("");
  const uv = daily.uv_index_max[0];
  const cards = [
    ["♨","Feels like",temp(current.apparent_temperature),"Apparent temperature"],
    ["≋","Wind",display(unit === "f" && Number.isFinite(current.wind_speed_10m) ? current.wind_speed_10m * .621371 : current.wind_speed_10m,unit === "f" ? " mph" : " km/h"),"Current wind speed"],
    ["◈","Humidity",display(current.relative_humidity_2m,"%"),"Relative humidity"],
    ["☂","Rain chance",display(daily.precipitation_probability_max[0],"%"),"Today's highest chance"],
    ["☀","UV index",display(uv),!Number.isFinite(uv) ? "Today's maximum" : uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : "Very high"],
    ["◒","Sunset",timeText(daily.sunset[0]),"Sunrise " + timeText(daily.sunrise[0])]
  ];
  $("details").innerHTML = cards.map(([symbol,title,value,note]) => '<article class="metric"><h3><span aria-hidden="true">' +
    symbol + '</span>' + title + '</h3><strong>' + value + '</strong><p>' + note + '</p></article>').join("");
}
const forecastParams = {
  timezone:"auto", forecast_days:"10",
  current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
  hourly:"temperature_2m,weather_code,is_day,precipitation_probability",
  daily:"weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset"
};
async function json(url, controller) {
  const timeout = setTimeout(() => controller.abort("timeout"), 10000);
  try {
    const response = await fetch(url,{signal:controller.signal});
    if (!response.ok) throw new Error("Request failed");
    return await response.json();
  } finally { clearTimeout(timeout); }
}
async function load(nextCity, silent = false) {
  currentRequest?.abort();
  const controller = new AbortController();
  currentRequest = controller;
  if (!silent) status("Loading weather for " + nextCity.name + "…");
  const key = "skyline-weather-" + nextCity.latitude + "," + nextCity.longitude;
  try {
    const params = new URLSearchParams({...forecastParams,latitude:nextCity.latitude,longitude:nextCity.longitude});
    const data = await json("https://api.open-meteo.com/v1/forecast?" + params,controller);
    if (currentRequest !== controller) return;
    if (!data.current || !data.hourly || !data.daily) throw new Error("Incomplete forecast");
    forecast = data;
    loadedAt = Date.now();
    dataSource = "live";
    if (city !== nextCity) $("answer").textContent = "";
    city = nextCity;
    save("skyline-city",city);
    save(key,{data,stamp:Date.now()});
    render();
    if (!silent) $("hours").scrollLeft = 0;
    status("Updated " + new Date(loadedAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) + " · Auto-refresh every 5 min");
  } catch {
    if (currentRequest !== controller) return;
    const cached = saved(key);
    if (cached?.data) {
      city = nextCity;
      forecast = cached.data;
      dataSource = "saved";
      render();
      status("Showing saved weather from " + new Date(cached.stamp).toLocaleString() + ".");
    } else {
      status("Could not load weather for " + nextCity.name + ". Check your connection and try again.");
      if (!forecast && nextCity === defaultCity && typeof exampleForecast === "function") {
        forecast = exampleForecast();
        dataSource = "sample";
        render();
        status("Live weather is unavailable. Showing an illustrative forecast for Shimla.");
      }
    }
  } finally {
    if (currentRequest === controller) currentRequest = null;
  }
}
const results = $("results");
function closeSearch() {
  clearTimeout(searchTimer);
  searchRequest?.abort();
  results.hidden = true;
}
function searchMessage(message) {
  const p = document.createElement("p");
  p.textContent = message;
  results.replaceChildren(p);
  results.hidden = false;
}
async function search(selectFirst = false) {
  clearTimeout(searchTimer);
  searchRequest?.abort();
  const q = $("query").value.trim();
  if (q.length < 2) { results.hidden = true; return; }
  const request = new AbortController();
  searchRequest = request;
  const params = new URLSearchParams({name:q,count:6,language:"en",format:"json"});
  const select = result => {
    closeSearch();
    $("query").value = "";
    load(result);
  };
  try {
    const data = await json("https://geocoding-api.open-meteo.com/v1/search?" + params,request);
    if (request.signal.aborted) return;
    if (!data.results?.length) return searchMessage("No cities found.");
    if (selectFirst) return select(data.results[0]);
    results.replaceChildren(...data.results.map(result => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = [result.name,result.admin1,result.country].filter(Boolean).join(", ");
      button.addEventListener("click",() => select(result));
      return button;
    }));
    results.hidden = false;
  } catch {
    if (!request.signal.aborted || request.signal.reason === "timeout") searchMessage("City search is unavailable. Try again.");
  }
}
$("query").addEventListener("input",() => {
  closeSearch();
  searchTimer = setTimeout(() => search(),300);
});
$("search").addEventListener("submit",event => { event.preventDefault(); search(true); });
$("search").addEventListener("keydown",event => {
  if (event.key === "Escape") { closeSearch(); $("query").focus(); }
  if (event.key === "ArrowDown" && !results.hidden) {
    const buttons = [...results.querySelectorAll("button")];
    if (!buttons.length) return;
    event.preventDefault();
    buttons[(buttons.indexOf(document.activeElement) + 1) % buttons.length].focus();
  }
});
document.addEventListener("pointerdown", event => {
  if (!$("search").contains(event.target)) closeSearch();
});
$("locate").addEventListener("click",() => {
  if (!navigator.geolocation) return status("Location is unavailable. Search for your city instead.");
  $("locate").disabled = true;
  status("Finding your location…");
  navigator.geolocation.getCurrentPosition(({coords}) => {
    $("locate").disabled = false;
    load({name:"My location",latitude:Number(coords.latitude.toFixed(3)),longitude:Number(coords.longitude.toFixed(3))});
  },() => {
    $("locate").disabled = false;
    status("Could not access your location. Search for your city instead.");
  },{timeout:8000,maximumAge:60000});
});
["c","f"].forEach(next => $(next).addEventListener("click",() => {
  unit = next;
  save("skyline-unit",unit);
  render();
}));
function exampleForecast() {
  const start = new Date();
  start.setUTCHours(0,0,0,0);
  const date = (day,hour = 0) => new Date(+start + (day * 24 + hour) * 3600000).toISOString().slice(0,16);
  const days = [0,1,2,3,4,5,6,7,8,9];
  const hours = Array.from({length:48},(_,i) => i);
  return {
    current:{time:date(0,14),temperature_2m:16,weather_code:2,is_day:1,apparent_temperature:15,wind_speed_10m:12,relative_humidity_2m:58},
    daily:{time:days.map(i => date(i).slice(0,10)),weather_code:[2,0,2,3,61,61,2,0,1,2],temperature_2m_max:[18,20,19,18,15,14,16,18,20,19],temperature_2m_min:[8,9,10,9,8,7,8,9,10,10],precipitation_probability_max:[10],uv_index_max:[3],sunrise:[date(0,7)],sunset:[date(0,17)]},
    hourly:{time:hours.map(i => date(0,i)),temperature_2m:hours.map(i => Math.round(12 + 5 * Math.cos((i-14)*Math.PI/12))),weather_code:hours.map(i => i%7 ? 2 : 0),is_day:hours.map(i => Number(i%24 >= 7 && i%24 < 17)),precipitation_probability:hours.map(() => 0)}
  };
}
const refreshInterval = 5 * 60 * 1000;
const refreshIfDue = () => {
  if (!document.hidden && !currentRequest && Date.now() - loadedAt >= refreshInterval) load(city, true);
};
$("refresh").addEventListener("click", () => { if (!currentRequest) load(city, true); });
document.addEventListener("visibilitychange", refreshIfDue);
window.addEventListener("online", refreshIfDue);
setInterval(refreshIfDue, refreshInterval);

function updateBrief() {
  const {daily,current} = forecast;
  const rain = daily.precipitation_probability_max[0];
  const source = dataSource === "saved" ? "Saved forecast · " : dataSource === "sample" ? "Sample forecast · " : "";
  $("brief").textContent = source + "Today in " + city.name + ": " + condition(current.weather_code,current.is_day === 1)[1].toLowerCase() +
    ", with a high of " + temp(daily.temperature_2m_max[0]) + " and a low of " + temp(daily.temperature_2m_min[0]) +
    (Number.isFinite(rain) ? ". Rain chance peaks at " + rain + "%." : ".");
}
function renderSky() {
  const sky = $("sky-effect");
  const choice = $("effect-mode").value || "live";
  const code = forecast?.current.weather_code;
  const isDay = forecast?.current.is_day === 1;
  const live = code === 0 ? (isDay ? "sun" : "stars") : [71,73,75,77,85,86].includes(code) ? "snow"
    : code >= 51 ? "rain" : code <= 48 && code > 0 ? "cloud" : "";
  const effect = choice === "live" ? live : choice;
  if (sky.className === effect) return;
  sky.className = effect;
  const count = {rain:64,snow:38,stars:30,sun:1,cloud:4}[effect] || 0;
  sky.innerHTML = Array.from({length:count},(_,i) => {
    const x = (i * 47 + 19) % 101;
    const y = (i * 29 + 7) % 75;
    const duration = .7 + (i % 13) * .09;
    return '<i style="--x:' + x + '%;--y:' + y + '%;--t:' + duration + 's;--delay:-' + i * .17 + 's"></i>';
  }).join("");
}
$("effect-mode").addEventListener("change",renderSky);

function directAnswer(question, outlook) {
  const q = question.toLowerCase();
  const {current, daily} = forecast;
  const chance = daily.precipitation_probability_max[0];
  const prefix = dataSource === "saved" ? "Saved forecast · " : "";
  const wet = outlook.find(hour => hour.rain >= 50);
  const best = outlook.filter(hour => hour.daylight && Number.isFinite(hour.rain)).reduce((lowest,hour) =>
    !lowest || hour.rain < lowest.rain ? hour : lowest,null);
  let result;
  if (/sunset|sunrise|dusk|dawn|sun set|sun rise/.test(q)) {
    result = "Sunrise is at " + timeText(daily.sunrise[0]) + " and sunset is at " + timeText(daily.sunset[0]) + " local time.";
  } else if (/rain|umbrella|precip|shower/.test(q)) {
    result = Number.isFinite(chance) ? "Today's peak rain chance is " + chance + "%." : "Today's rain probability is unavailable.";
    result += wet ? " The first hour at 50% or higher starts at " + timeText(wet.time) + " (" + wet.rain + "%)." :
      outlook.some(hour => Number.isFinite(hour.rain)) ? " No hour with a reported probability reaches 50% in the next 24 hours." : "";
  } else if (/walk|run|outdoor|bike|cycling|picnic|hike|dry/.test(q)) {
    result = best ? "A daylight hour with the lowest forecast rain chance starts at " + timeText(best.time) +
      ". Expect " + best.temperature + " and a " + best.rain + "% chance of rain." : "A daylight window is unavailable in the next 24 hours.";
  } else if (/wind|breez|gust/.test(q)) {
    const speed = current.wind_speed_10m;
    result = Number.isFinite(speed) ? "Current wind is " + display(unit === "f" ? speed * .621371 : speed,unit === "f" ? " mph." : " km/h.") : "Current wind speed is unavailable.";
  } else if (/temp|warm|cold|hot|coat|jacket|feels/.test(q)) {
    result = "It's " + temp(current.temperature_2m) + " now and feels like " + temp(current.apparent_temperature) +
      ". Today's high is " + temp(daily.temperature_2m_max[0]) + " and the low is " + temp(daily.temperature_2m_min[0]) + ".";
  } else {
    result = "Try asking about rain, the best time for a walk, wind, temperature, sunrise or sunset.";
  }
  return prefix + result;
}

async function askWeather() {
  const question = $("question").value.trim();
  const answer = $("answer");
  if (!question) { $("question").focus(); return; }
  if (!forecast || dataSource === "sample") {
    answer.textContent = "Load live weather for a city to ask the assistant.";
    return;
  }
  const {hourly,current,daily} = forecast;
  const selectedCity = city;
  const start = Math.max(0,hourly.time.indexOf(current.time.slice(0,13) + ":00"));
  const outlook = hourly.time.slice(start,start + 24).map((time,index) => {
    const i = start + index;
    return {time, temperature:temp(hourly.temperature_2m[i]), rain:hourly.precipitation_probability[i],
      conditions:condition(hourly.weather_code[i],hourly.is_day[i] === 1)[1], daylight:hourly.is_day[i] === 1};
  });
  answer.textContent = directAnswer(question,outlook);
  let session;
  const model = globalThis.LanguageModel;
  if (!model) return;
  try {
    if (await model.availability() !== "available") return;
    session = await model.create();
    const prompt = "Answer the weather question in up to 75 words using only this forecast. Say when data is missing. Times are local. " +
      "Temperatures are in °" + unit.toUpperCase() + "; rain values are percentages. Data status: " + dataSource +
      ". City: " + city.name + ". Sunset: " + daily.sunset[0] + ". Hourly outlook: " + JSON.stringify(outlook) +
      ". Question: " + question;
    const result = await session.prompt(prompt);
    if (city === selectedCity && $("question").value.trim() === question && result?.trim()) answer.textContent = result;
  } catch {
    // The forecast-based answer is already visible.
  } finally {
    session?.destroy();
  }
}
$("ask").addEventListener("click", askWeather);
document.querySelector(".prompts").addEventListener("click", event => {
  const question = event.target.closest("button[data-question]")?.dataset.question;
  if (!question) return;
  $("question").value = question;
  askWeather();
});
$("question").addEventListener("keydown",event => {
  if (event.key === "Enter" && !$("ask").disabled) askWeather();
});
render();
load(city);
