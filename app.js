(function () {
  'use strict';

  var STORAGE_CONFIG = 'homeHub.config.v1';
  var STORAGE_EVENTS = 'homeHub.events.v1';
  var DEFAULTS = {
    city: 'Santiago',
    lat: '-33.4489',
    lon: '-70.6693',
    weatherUrl: 'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true&timezone=auto',
    audioUrl: '',
    youtubeId: '',
    youtubeTitle: '',
    youtubeSearchUrl: ''
  };
  var DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var config = loadConfig();
  var events = loadEvents();

  function byId(id) { return document.getElementById(id); }
  function text(id, value) { byId(id).textContent = value; }
  function trim(value) { return String(value || '').replace(/^\s+|\s+$/g, ''); }
  function loadConfig() {
    var saved = readJson(STORAGE_CONFIG);
    var result = {};
    var key;
    for (key in DEFAULTS) { result[key] = DEFAULTS[key]; }
    if (saved) { for (key in result) { if (saved[key] !== undefined) { result[key] = saved[key]; } } }
    return result;
  }
  function loadEvents() { return readJson(STORAGE_EVENTS) || []; }
  function readJson(key) {
    try { return JSON.parse(window.localStorage.getItem(key)); } catch (ignore) { return null; }
  }
  function saveJson(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (ignore) {}
  }

  function updateClock() {
    var now = new Date();
    var hours = String(now.getHours());
    var minutes = String(now.getMinutes());
    if (hours.length < 2) { hours = '0' + hours; }
    if (minutes.length < 2) { minutes = '0' + minutes; }
    text('clock', hours + ':' + minutes);
    text('date', DAYS[now.getDay()] + ' ' + now.getDate() + ' de ' + MONTHS[now.getMonth()] + ' de ' + now.getFullYear());
    text('greeting', now.getHours() < 12 ? 'BUEN DÍA' : (now.getHours() < 19 ? 'BUENA TARDE' : 'BUENA NOCHE'));
  }

  function setStatus(value, isError) {
    var node = byId('connectionStatus');
    node.textContent = value;
    node.style.color = isError ? '#9a5c4b' : '';
    node.style.backgroundColor = isError ? '#f8ebe5' : '';
  }

  function buildWeatherUrl() {
    var url = trim(config.weatherUrl) || DEFAULTS.weatherUrl;
    url = url.replace(/\{lat\}/g, encodeURIComponent(config.lat));
    url = url.replace(/\{lon\}/g, encodeURIComponent(config.lon));
    return url;
  }

  function loadWeather() {
    var request = new XMLHttpRequest();
    setStatus('Clima…', false);
    request.onreadystatechange = function () {
      if (request.readyState !== 4) { return; }
      if (request.status >= 200 && request.status < 300) {
        try { renderWeather(JSON.parse(request.responseText)); setStatus('Listo', false); }
        catch (ignore) { showWeatherError('Respuesta no reconocida'); }
      } else { showWeatherError('No disponible ahora'); }
    };
    request.onerror = function () { showWeatherError('Sin conexión'); };
    try { request.open('GET', buildWeatherUrl(), true); request.send(); }
    catch (ignore) { showWeatherError('URL no válida'); }
  }
  function showWeatherError(message) {
    text('weatherDescription', message);
    text('weatherTemperature', '--°');
    text('weatherFeels', 'Sensación --°');
    text('weatherHumidity', 'Humedad --%');
    setStatus('Revisar clima', true);
  }
  function weatherDescription(code) {
    var map = { 0: 'Cielo despejado', 1: 'Principalmente despejado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Niebla', 48: 'Niebla', 51: 'Llovizna', 53: 'Llovizna', 55: 'Llovizna', 61: 'Lluvia ligera', 63: 'Lluvia', 65: 'Lluvia intensa', 71: 'Nieve', 73: 'Nieve', 75: 'Nieve intensa', 80: 'Chubascos', 81: 'Chubascos', 82: 'Chubascos fuertes', 95: 'Tormenta' };
    return map[code] || 'Condición actual';
  }
  function renderWeather(data) {
    var current = data.current_weather || data.current || data;
    var temp = current.temperature;
    var feels = current.apparent_temperature || current.feels_like;
    var humidity = current.relativehumidity_2m || current.relative_humidity;
    var code = current.weathercode;
    if (code === undefined) { code = current.weather_code; }
    text('weatherCity', config.city || DEFAULTS.city);
    text('weatherTemperature', temp === undefined ? '--°' : Math.round(Number(temp)) + '°');
    text('weatherDescription', weatherDescription(Number(code)));
    text('weatherFeels', feels === undefined ? 'Sensación --°' : 'Sensación ' + Math.round(Number(feels)) + '°');
    text('weatherHumidity', humidity === undefined ? 'Humedad --%' : 'Humedad ' + Math.round(Number(humidity)) + '%');
    text('weatherIcon', Number(code) >= 51 ? '☂' : (Number(code) === 0 ? '☼' : '◌'));
  }

  function renderEvents() {
    var list = byId('eventList');
    var i;
    var item;
    var html = '';
    events.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    if (!events.length) { list.innerHTML = '<div class="empty-state">Aún no hay eventos. Añade el primero arriba.</div>'; return; }
    for (i = 0; i < events.length; i += 1) {
      item = events[i];
      html += '<div class="event-item"><div class="event-main"><div class="event-title">' + escapeHtml(item.title) + '</div><div class="event-time">' + formatEventTime(item) + '</div></div><button class="remove-event" data-index="' + i + '" type="button">Eliminar</button></div>';
    }
    list.innerHTML = html;
    var buttons = list.getElementsByTagName('button');
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].onclick = removeEvent;
    }
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, function (char) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]; }); }
  function formatEventTime(item) {
    var date = item.date ? item.date.split('-') : [];
    var display = date.length === 3 ? date[2] + '/' + date[1] + '/' + date[0] : 'Fecha pendiente';
    return display + (item.time ? ' · ' + item.time : '');
  }
  function addEvent(event) {
    var title = trim(byId('eventTitle').value);
    if (!title) { return; }
    events.push({ title: title, date: byId('eventDate').value || '9999-12-31', time: byId('eventTime').value || '' });
    saveJson(STORAGE_EVENTS, events);
    byId('eventForm').reset();
    renderEvents();
    event.preventDefault();
  }
  function removeEvent(event) {
    var index = Number(event.target.getAttribute('data-index'));
    events.splice(index, 1);
    saveJson(STORAGE_EVENTS, events);
    renderEvents();
  }

  function applyAudio() {
    var audio = byId('audioPlayer');
    var url = trim(config.audioUrl);
    if (url) {
      audio.src = url;
      text('audioStatus', 'Listo para reproducir · toca ▶ para comenzar.');
    } else {
      audio.removeAttribute('src');
      text('audioStatus', 'Configura una URL de audio en ☼.');
    }
  }
  function applyYoutube() {
    var id = trim(config.youtubeId).replace(/[^a-zA-Z0-9_-]/g, '');
    var wrap = byId('youtubePlayerWrap');
    if (id) {
      byId('youtubePlayer').src = 'https://www.youtube.com/embed/' + id + '?rel=0&modestbranding=1';
      wrap.className = 'youtube-wrap';
      text('youtubeNowPlaying', config.youtubeTitle ? 'Seleccionado: ' + config.youtubeTitle : 'Video seleccionado.');
    } else {
      byId('youtubePlayer').src = 'about:blank';
      wrap.className = 'youtube-wrap is-hidden';
      text('youtubeNowPlaying', '');
    }
  }

  function openYoutubeSearch() {
    byId('youtubeSearchPanel').className = 'modal';
    byId('youtubeSearchQuery').focus();
  }
  function closeYoutubeSearch() { byId('youtubeSearchPanel').className = 'modal is-hidden'; }
  function buildSearchUrl(query) {
    var endpoint = trim(config.youtubeSearchUrl);
    if (!endpoint) { return ''; }
    if (endpoint.indexOf('{q}') !== -1) { return endpoint.replace(/\{q\}/g, encodeURIComponent(query)); }
    return endpoint + (endpoint.indexOf('?') === -1 ? '?' : '&') + 'q=' + encodeURIComponent(query);
  }
  function searchYoutube(event) {
    var query = trim(byId('youtubeSearchQuery').value);
    var url = buildSearchUrl(query);
    var request;
    if (!query) { text('youtubeSearchStatus', 'Escribe el nombre de una canción, artista o video.'); event.preventDefault(); return; }
    if (!url) { text('youtubeSearchStatus', 'Configura primero un endpoint seguro de búsqueda en ☼.'); event.preventDefault(); return; }
    text('youtubeSearchStatus', 'Buscando…');
    byId('youtubeSearchResults').innerHTML = '';
    request = new XMLHttpRequest();
    request.onreadystatechange = function () {
      if (request.readyState !== 4) { return; }
      if (request.status >= 200 && request.status < 300) {
        try { renderSearchResults(JSON.parse(request.responseText)); }
        catch (ignore) { showSearchError('La respuesta no tiene un formato válido.'); }
      } else { showSearchError('No se pudo completar la búsqueda.'); }
    };
    request.onerror = function () { showSearchError('Sin conexión con el endpoint de búsqueda.'); };
    try { request.open('GET', url, true); request.send(); }
    catch (ignore) { showSearchError('URL de búsqueda no válida.'); }
    event.preventDefault();
  }
  function showSearchError(message) {
    text('youtubeSearchStatus', message);
    byId('youtubeSearchResults').innerHTML = '<div class="search-empty">Revisa la configuración del endpoint y vuelve a intentar.</div>';
  }
  function renderSearchResults(data) {
    var items = data.items || data.results || [];
    var container = byId('youtubeSearchResults');
    var i;
    var item;
    var id;
    var snippet;
    var result;
    var image;
    var copy;
    var title;
    var channel;
    container.innerHTML = '';
    if (!items.length) { text('youtubeSearchStatus', 'No encontré videos para esa búsqueda.'); container.innerHTML = '<div class="search-empty">Prueba con otro término.</div>'; return; }
    text('youtubeSearchStatus', items.length + ' resultado(s). Selecciona uno para reproducirlo.');
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      snippet = item.snippet || item;
      id = item.id && item.id.videoId ? item.id.videoId : (item.videoId || item.id);
      title = snippet.title || item.title || 'Video sin título';
      channel = snippet.channelTitle || item.channelTitle || item.channel || '';
      if (!id) { continue; }
      result = document.createElement('button');
      result.className = 'search-result';
      result.type = 'button';
      result.setAttribute('data-video-id', id);
      result.setAttribute('data-video-title', title);
      image = document.createElement('img');
      image.alt = '';
      image.src = snippet.thumbnails && snippet.thumbnails.medium ? snippet.thumbnails.medium.url : (item.thumbnail || '');
      copy = document.createElement('span');
      copy.className = 'search-result-copy';
      copy.innerHTML = '<span class="search-result-title">' + escapeHtml(title) + '</span><span class="search-result-channel">' + escapeHtml(channel) + '</span>';
      result.appendChild(image);
      result.appendChild(copy);
      result.onclick = selectYoutubeResult;
      container.appendChild(result);
    }
  }
  function selectYoutubeResult(event) {
    config.youtubeId = event.currentTarget.getAttribute('data-video-id');
    config.youtubeTitle = event.currentTarget.getAttribute('data-video-title') || '';
    saveJson(STORAGE_CONFIG, config);
    applyYoutube();
    closeYoutubeSearch();
  }

  function openSettings() {
    byId('settingsCity').value = config.city;
    byId('settingsWeatherUrl').value = config.weatherUrl;
    byId('settingsLat').value = config.lat;
    byId('settingsLon').value = config.lon;
    byId('settingsAudioUrl').value = config.audioUrl;
    byId('settingsYoutubeId').value = config.youtubeId;
    byId('settingsYoutubeSearchUrl').value = config.youtubeSearchUrl;
    byId('settingsPanel').className = 'settings-panel';
    byId('settingsCity').focus();
  }
  function closeSettings() { byId('settingsPanel').className = 'settings-panel is-hidden'; }
  function saveSettings(event) {
    config.city = trim(byId('settingsCity').value) || DEFAULTS.city;
    config.weatherUrl = trim(byId('settingsWeatherUrl').value) || DEFAULTS.weatherUrl;
    config.lat = trim(byId('settingsLat').value) || DEFAULTS.lat;
    config.lon = trim(byId('settingsLon').value) || DEFAULTS.lon;
    config.audioUrl = trim(byId('settingsAudioUrl').value);
    config.youtubeId = trim(byId('settingsYoutubeId').value);
    config.youtubeSearchUrl = trim(byId('settingsYoutubeSearchUrl').value);
    saveJson(STORAGE_CONFIG, config);
    text('weatherCity', config.city);
    applyAudio();
    applyYoutube();
    closeSettings();
    loadWeather();
    event.preventDefault();
  }
  function resetSettings() {
    config = loadConfig();
    config = { city: DEFAULTS.city, lat: DEFAULTS.lat, lon: DEFAULTS.lon, weatherUrl: DEFAULTS.weatherUrl, audioUrl: '', youtubeId: '', youtubeTitle: '', youtubeSearchUrl: '' };
    saveJson(STORAGE_CONFIG, config);
    openSettings();
  }

  byId('openSettings').onclick = openSettings;
  byId('closeSettings').onclick = closeSettings;
  byId('settingsPanel').getElementsByClassName('settings-backdrop')[0].onclick = closeSettings;
  byId('settingsForm').onsubmit = saveSettings;
  byId('resetSettings').onclick = resetSettings;
  byId('eventForm').onsubmit = addEvent;
  byId('refreshWeather').onclick = loadWeather;
  byId('openYoutubeSearch').onclick = openYoutubeSearch;
  byId('openYoutubeSearchEmpty').onclick = openYoutubeSearch;
  byId('closeYoutubeSearch').onclick = closeYoutubeSearch;
  byId('youtubeSearchPanel').getElementsByClassName('modal-backdrop')[0].onclick = closeYoutubeSearch;
  byId('youtubeSearchForm').onsubmit = searchYoutube;
  updateClock();
  window.setInterval(updateClock, 1000);
  text('weatherCity', config.city);
  renderEvents();
  applyAudio();
  applyYoutube();
  loadWeather();
}());
