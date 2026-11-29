(function () {
  'use strict';

  var path = window.location.pathname || '/';
  var isLibrary = path.replace(/\\/+$/, '') === '/articles';
  var isGuide = /^\\/articles\\/[^/]+\\/?$/.test(path);
  if (!isLibrary && !isGuide) return;

  function makeId() {
    return window.crypto && typeof window.crypto.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : 'trz_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function storageValue(storage, key, create) {
    var value = storage.getItem(key);
    if (!value) {
      value = create();
      storage.setItem(key, value);
    }
    return value;
  }

  var visitorId = storageValue(localStorage, 'trz_visitor_id', makeId);
  var sessionId = storageValue(sessionStorage, 'trz_session_id', makeId);
  var trackingCode = storageValue(sessionStorage, 'trz_short_code', function () {
    var chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    var suffix = '';
    for (var i = 0; i < 4; i++) suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'TRZ-' + suffix;
  });

  var params = new URLSearchParams(window.location.search);
  var referrer = document.referrer || null;
  var source = (params.get('utm_source') || '').trim().toLowerCase();
  var medium = (params.get('utm_medium') || '').trim().toLowerCase();
  var campaign = params.get('utm_campaign') || null;

  if (!source && referrer) {
    try {
      var refHost = new URL(referrer).hostname.toLowerCase();
      if (refHost && refHost !== window.location.hostname) {
        if (refHost.indexOf('google.') !== -1) { source = 'google'; medium = 'organic'; }
        else if (refHost.indexOf('facebook.') !== -1 || refHost === 'fb.com') { source = 'facebook'; medium = 'organic_social'; }
        else if (refHost.indexOf('instagram.') !== -1) { source = 'instagram'; medium = 'organic_social'; }
        else if (refHost.indexOf('blogger.') !== -1 || refHost.indexOf('blogspot.') !== -1) { source = 'blogger'; medium = 'referral'; }
        else if (refHost.indexOf('chatgpt.') !== -1) { source = 'chatgpt'; medium = 'referral'; }
        else { source = refHost.replace(/^www\\./, ''); medium = 'referral'; }
      }
    } catch (error) {}
  }
  if (!source) { source = 'direct'; medium = medium || 'none'; }

  var userAgent = navigator.userAgent || '';
  var device = /tablet|ipad/i.test(userAgent) ? 'tablet' :
    (/android|iphone|ipod|mobile/i.test(userAgent) ? 'mobile' : 'desktop');
  var isTest = params.get('test') === 'true' || params.get('is_test') === '1' || params.get('trz_test') === '1' ||
    sessionStorage.getItem('trz_test_mode') === 'true' ||
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (isTest) sessionStorage.setItem('trz_test_mode', 'true');

  var common = {
    session_id: sessionId,
    tracking_code: trackingCode,
    visitor_id: visitorId,
    page: path + window.location.hash,
    source: source,
    utm_source: source,
    utm_medium: medium,
    utm_campaign: campaign,
    referrer: referrer,
    device: device,
    is_test: isTest
  };

  function send(eventName) {
    var payload = Object.assign({}, common, { event: eventName });
    try {
      fetch('/api/trz-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify(payload)
      }).catch(function () {});
    } catch (error) {}
  }

  if (!sessionStorage.getItem('trz_session_started')) {
    sessionStorage.setItem('trz_session_started', 'true');
    send('session_started');
  }
  send(isLibrary ? 'guide_library_view' : 'guide_view');

  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!anchor) return;

    var href;
    try { href = new URL(anchor.href, window.location.href); } catch (error) { return; }

    if (href.hostname === 'wa.me' || href.hostname.endsWith('.wa.me') ||
        href.hostname === 'api.whatsapp.com' || href.hostname === 'web.whatsapp.com') {
      send('guide_whatsapp_click');
      return;
    }

    if (href.origin === window.location.origin &&
        (href.hash === '#booking' || href.hash === '#event-services' ||
         anchor.hasAttribute('data-guide-cta'))) {
      send('guide_cta_click');
      return;
    }

    if (isLibrary && href.origin === window.location.origin &&
        /^\\/articles\\/[^/]+\\/?$/.test(href.pathname)) {
      send('guide_card_click');
    }
  }, true);
})();
