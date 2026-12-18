/* The Rental Zone TT — standalone guide analytics.
   Uses the existing /api/trz-track endpoint and visitor_events table. */
(function () {
  'use strict';
  if (window.__trzGuideTrackingLoaded) return;
  window.__trzGuideTrackingLoaded = true;

  var params = new URLSearchParams(window.location.search);
  var referrer = document.referrer || null;
  var trackingCode = params.get('tracking_code') || params.get('utm_content') || null;

  function stored(key, make) {
    try {
      var value = localStorage.getItem(key);
      if (!value) { value = make(); localStorage.setItem(key, value); }
      return value;
    } catch (_) { return make(); }
  }
  function sessionStored(key, make) {
    try {
      var value = sessionStorage.getItem(key);
      if (!value) { value = make(); sessionStorage.setItem(key, value); }
      return value;
    } catch (_) { return make(); }
  }
  function randomId() {
    return (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : 'trz-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function shortCode() {
    var chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', value = '';
    for (var i = 0; i < 4; i++) value += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'TRZ-' + value;
  }

  var visitorId = stored('trz_visitor_id', randomId);
  var sessionId = sessionStored('trz_session_id', randomId);
  var short = sessionStored('trz_short_code', shortCode);
  var clickId = params.get('gclid') || params.get('gbraid') || params.get('wbraid') ||
    params.get('fbclid') || params.get('msclkid') || null;
  var source = params.get('utm_source') || '';
  var medium = params.get('utm_medium') || '';
  var campaign = params.get('utm_campaign') || null;
  var host = '';
  try { host = referrer ? new URL(referrer).hostname.toLowerCase() : ''; } catch (_) {}

  if (!source && clickId) {
    source = params.has('fbclid') ? 'facebook' : (params.has('msclkid') ? 'bing' : 'google');
    medium = params.has('fbclid') ? 'paid_social' : 'cpc';
  } else if (!source && host) {
    if (host === 'google.com' || host.endsWith('.google.com') || host === 'google.tt') {
      source = 'google'; medium = 'organic';
    } else if (host.indexOf('bing.com') !== -1) {
      source = 'bing'; medium = 'organic';
    } else if (host.indexOf('facebook.com') !== -1 || host === 'fb.com' || host === 'l.facebook.com') {
      source = 'facebook'; medium = 'organic_social';
    } else if (host.indexOf('instagram.com') !== -1) {
      source = 'instagram'; medium = 'organic_social';
    } else if (host.indexOf('tiktok.com') !== -1) {
      source = 'tiktok'; medium = 'organic_social';
    } else {
      source = host.replace(/^www\\./, ''); medium = 'referral';
    }
  }
  if (!source) { source = 'direct'; medium = medium || 'none'; }
  if (!medium) medium = 'referral';

  var ua = navigator.userAgent || '';
  var device = /tablet|ipad/i.test(ua) ? 'tablet' : (/android|iphone|ipod|mobile/i.test(ua) ? 'mobile' : 'desktop');
  var isTest = params.get('test') === 'true' || params.get('is_test') === '1' || params.get('trz_test') === '1';
  var page = window.location.pathname + window.location.hash;

  function send(eventName, extra) {
    var payload = {
      session_id: sessionId,
      tracking_code: trackingCode || short,
      visitor_id: visitorId,
      event: eventName,
      page: page,
      page_duration_seconds: 0,
      source: source,
      utm_source: source,
      utm_medium: medium,
      utm_campaign: campaign,
      utm_content: params.get('utm_content') || null,
      utm_term: params.get('utm_term') || null,
      click_id: clickId,
      referrer: referrer,
      device: device,
      is_test: isTest
    };
    if (extra && extra.link_url) payload.link_url = extra.link_url;
    try {
      fetch('/api/trz-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'same-origin'
      }).catch(function () {});
    } catch (_) {}
  }

  send('viewed_landing_page');

  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.href || '';
    if (href.startsWith('https://wa.me/') || href.startsWith('https://api.whatsapp.com/')) {
      send('whatsapp_clicked', { link_url: href });
    }
  }, true);
})();
