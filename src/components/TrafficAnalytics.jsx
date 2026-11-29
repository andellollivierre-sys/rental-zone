import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

const PAGE_SIZE = 1000;

const formatNumber = (value) => new Intl.NumberFormat('en-US').format(value || 0);

const sourceLabel = (raw) => {
  const value = String(raw || 'direct').trim().toLowerCase();
  if (!value || value === 'none' || value === '(not set)') return 'Direct';
  if (['fb', 'facebook', 'm.facebook.com', 'www.facebook.com'].includes(value)) return 'Facebook';
  if (['ig', 'instagram'].includes(value)) return 'Instagram';
  if (['chatgpt', 'chatgpt.com'].includes(value)) return 'ChatGPT';
  if (value === 'google') return 'Google';
  if (value === 'blogger') return 'Blogger';
  if (value === 'youtube') return 'YouTube';
  return value.replace(/^www\./, '').replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const mediumLabel = (raw) => {
  const value = String(raw || '').trim().toLowerCase();
  if (!value || value === '(not set)') return 'Unspecified';
  if (value === 'paid' || value === 'paid_social') return 'Paid social';
  if (value === 'organic_social') return 'Organic social';
  if (value === 'organic') return 'Organic search';
  if (value === 'referral') return 'Referral';
  if (value === 'none') return 'Direct';
  return value.replace(/_/g, ' ');
};

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '14px',
  padding: '16px',
  minWidth: 0
};

const Metric = ({ label, value, note, accent = '#0f172a' }) => (
  <div style={cardStyle}>
    <div style={{ color: '#64748b', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div>
    <div style={{ color: accent, fontSize: '26px', fontWeight: 850, marginTop: '5px', lineHeight: 1.2 }}>{formatNumber(value)}</div>
    {note && <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '5px' }}>{note}</div>}
  </div>
);

const BarRow = ({ label, value, max, detail }) => (
  <div style={{ marginBottom: '13px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '12px', marginBottom: '5px' }}>
      <strong style={{ color: '#334155', overflowWrap: 'anywhere' }}>{label}</strong>
      <span style={{ color: '#0f172a', fontWeight: 800, whiteSpace: 'nowrap' }}>{formatNumber(value)}{detail ? ` · ${detail}` : ''}</span>
    </div>
    <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '99px', overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${max ? Math.max(2, (value / max) * 100) : 0}%`, background: '#2563eb', borderRadius: '99px' }} />
    </div>
  </div>
);

export default function TrafficAnalytics() {
  const [rangeDays, setRangeDays] = useState(30);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const since = new Date();
      since.setDate(since.getDate() - rangeDays);
      const collected = [];
      let from = 0;

      while (true) {
        const { data, error: queryError } = await supabase
          .from('visitor_events')
          .select('session_id, visitor_id, tracking_code, event, page, source, utm_source, utm_medium, utm_campaign, referrer, device, created_at, is_test')
          .eq('is_test', false)
          .gte('created_at', since.toISOString())
          .order('created_at', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);

        if (queryError) throw queryError;
        const batch = data || [];
        collected.push(...batch);
        if (batch.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      setEvents(collected);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Traffic analytics load failed:', err);
      setError(err.message || 'Could not load website traffic.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // The range is the only input that should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeDays]);

  const report = useMemo(() => {
    const starts = events.filter((item) => item.event === 'session_started' && item.session_id);
    const sessions = new Set(starts.map((item) => item.session_id));
    const identifiedVisitors = new Set(starts.map((item) => item.visitor_id).filter(Boolean));

    const sources = {};
    const mediums = {};
    const campaigns = {};
    const devices = {};
    const daily = {};
    starts.forEach((item) => {
      const source = sourceLabel(item.utm_source || item.source || 'direct');
      const medium = mediumLabel(item.utm_medium);
      sources[source] = (sources[source] || 0) + 1;
      mediums[medium] = (mediums[medium] || 0) + 1;
      if (item.utm_campaign) campaigns[item.utm_campaign] = (campaigns[item.utm_campaign] || 0) + 1;
      const device = item.device || 'Unknown';
      devices[device] = (devices[device] || 0) + 1;
      const date = new Date(item.created_at).toLocaleDateString('en-CA');
      daily[date] = (daily[date] || 0) + 1;
    });

    const viewEvents = events.filter((item) =>
      item.event === 'viewed_landing_page' ||
      item.event === 'viewed_booking_page' ||
      item.event === 'our_bouncer_view' ||
      item.event === 'how_it_works_view' ||
      item.event === 'contact_view' ||
      item.event === 'faq_view' ||
      item.event === 'simple_homepage_view'
    );
    const pages = {};
    viewEvents.forEach((item) => {
      const page = item.page || '(page not recorded)';
      if (!pages[page]) pages[page] = new Set();
      if (item.session_id) pages[page].add(item.session_id);
    });

    const actionEvents = [
      ['Clicked Book Now', ['clicked_book_now', 'simple_homepage_booking_click', 'our_bouncer_book_click']],
      ['Started Booking', ['booking_started']],
      ['Booking Submitted', ['booking_submitted', 'promo_booking_submitted']],
      ['Clicked WhatsApp', ['whatsapp_clicked']],
      ['Clicked Promotional Offer', ['clicked_promotional_offer']],
      ['Checked Availability', ['clicked_check_availability', 'availability_check_started']]
    ];
    const actions = actionEvents.map(([label, names]) => ({
      label,
      sessions: new Set(events.filter((item) => names.includes(item.event)).map((item) => item.session_id).filter(Boolean)).size
    }));

    const top = (object) => Object.entries(object)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    const pageRows = Object.entries(pages)
      .map(([label, value]) => ({ label, value: value.size }))
      .sort((a, b) => b.value - a.value);

    const dayRows = Object.entries(daily).sort(([a], [b]) => a.localeCompare(b));
    return {
      sessionCount: sessions.size,
      visitorCount: identifiedVisitors.size,
      sourceRows: top(sources),
      mediumRows: top(mediums),
      campaignRows: top(campaigns).slice(0, 8),
      deviceRows: top(devices),
      pageRows,
      actions,
      dayRows,
      bookingSubmitSessions: actions.find((item) => item.label === 'Booking Submitted')?.sessions || 0,
      whatsappSessions: actions.find((item) => item.label === 'Clicked WhatsApp')?.sessions || 0
    };
  }, [events]);

  const maxSource = Math.max(1, ...report.sourceRows.map((item) => item.value));
  const maxPage = Math.max(1, ...report.pageRows.map((item) => item.value));
  const maxDay = Math.max(1, ...report.dayRows.map((item) => item[1]));
  const chartRows = rangeDays === 90 ? report.dayRows.filter((_, index) => index % 3 === 0 || index === report.dayRows.length - 1) : report.dayRows;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0, color: '#0f172a', fontSize: '17px' }}>Website Traffic & Growth</h3>
          <p style={{ margin: '5px 0 0', color: '#64748b', fontSize: '12px' }}>First-party visitor events recorded by the TRZ website in Supabase. Test-flagged events excluded. This measures visits on the TRZ website; external article reads are not counted unless the reader clicks through to TRZ.</p>
        </div>
        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
          {[7, 30, 90].map((days) => (
            <button key={days} onClick={() => setRangeDays(days)} style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px 11px', background: rangeDays === days ? '#0f172a' : '#fff', color: rangeDays === days ? '#fff' : '#334155', fontWeight: 800, fontSize: '12px' }}>{days} days</button>
          ))}
          <button onClick={loadEvents} disabled={loading} style={{ border: 'none', borderRadius: '8px', padding: '8px 11px', background: '#2563eb', color: '#fff', fontWeight: 800, fontSize: '12px' }}>{loading ? 'Loading…' : 'Refresh'}</button>
        </div>
      </div>

      {error && <div style={{ ...cardStyle, borderColor: '#fecaca', color: '#b91c1c', fontSize: '13px' }}>Traffic data could not be loaded: {error}</div>}

      {loading ? (
        <div style={{ ...cardStyle, textAlign: 'center', color: '#64748b', padding: '32px' }}>Loading verified website activity…</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
            <Metric label="Sessions" value={report.sessionCount} note={`Last ${rangeDays} days`} />
            <Metric label="Identified Visitors" value={report.visitorCount} note="Unique visitor IDs present" accent="#2563eb" />
            <Metric label="Booking Submit Sessions" value={report.bookingSubmitSessions} note="Tracked submit events" accent="#15803d" />
            <Metric label="WhatsApp Click Sessions" value={report.whatsappSessions} note="Tracked click events" accent="#0f766e" />
          </div>

          <div style={{ ...cardStyle }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', alignItems: 'baseline' }}>
              <h4 style={{ margin: 0, fontSize: '14px', color: '#0f172a' }}>Sessions over time</h4>
              <span style={{ color: '#94a3b8', fontSize: '11px' }}>Daily session-start events</span>
            </div>
            {chartRows.length ? (
              <div style={{ height: '150px', display: 'flex', alignItems: 'end', gap: '4px', marginTop: '18px', borderBottom: '1px solid #cbd5e1', paddingBottom: '22px' }}>
                {chartRows.map(([date, value]) => (
                  <div key={date} title={`${date}: ${value} sessions`} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'end', alignItems: 'center', gap: '4px' }}>
                    <div style={{ width: '100%', maxWidth: '26px', height: `${Math.max(3, (value / maxDay) * 100)}%`, background: '#3b82f6', borderRadius: '4px 4px 0 0' }} />
                    <span style={{ color: '#94a3b8', fontSize: '9px', whiteSpace: 'nowrap', transform: 'rotate(-35deg)', transformOrigin: 'top center' }}>{date.slice(5)}</span>
                  </div>
                ))}
              </div>
            ) : <p style={{ color: '#64748b', fontSize: '12px' }}>No sessions recorded in this period.</p>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            <div style={cardStyle}>
              <h4 style={{ margin: '0 0 16px', fontSize: '14px', color: '#0f172a' }}>Where visitors came from</h4>
              {report.sourceRows.length ? report.sourceRows.map((item) => <BarRow key={item.label} label={item.label} value={item.value} max={maxSource} />) : <p style={{ color: '#64748b', fontSize: '12px' }}>No source data.</p>}
            </div>
            <div style={cardStyle}>
              <h4 style={{ margin: '0 0 16px', fontSize: '14px', color: '#0f172a' }}>Traffic type</h4>
              {report.mediumRows.map((item) => <BarRow key={item.label} label={item.label} value={item.value} max={Math.max(1, ...report.mediumRows.map((row) => row.value))} />)}
              <h4 style={{ margin: '20px 0 12px', fontSize: '14px', color: '#0f172a' }}>Devices</h4>
              {report.deviceRows.map((item) => <BarRow key={item.label} label={item.label} value={item.value} max={Math.max(1, ...report.deviceRows.map((row) => row.value))} />)}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            <div style={cardStyle}>
              <h4 style={{ margin: '0 0 15px', fontSize: '14px', color: '#0f172a' }}>Pages / sections viewed</h4>
              {report.pageRows.length ? report.pageRows.map((item) => <BarRow key={item.label} label={item.label} value={item.value} max={maxPage} detail="sessions" />) : <p style={{ color: '#64748b', fontSize: '12px' }}>No section-view events recorded.</p>}
              <p style={{ color: '#94a3b8', fontSize: '10px', margin: '12px 0 0' }}>Counts are distinct sessions with a tracked view event, not raw page loads.</p>
            </div>
            <div style={cardStyle}>
              <h4 style={{ margin: '0 0 15px', fontSize: '14px', color: '#0f172a' }}>What visitors did</h4>
              {report.actions.map((item) => <BarRow key={item.label} label={item.label} value={item.sessions} max={Math.max(1, ...report.actions.map((row) => row.sessions))} detail="sessions" />)}
            </div>
          </div>

          {report.campaignRows.length > 0 && (
            <div style={cardStyle}>
              <h4 style={{ margin: '0 0 12px', fontSize: '14px', color: '#0f172a' }}>Campaigns bringing visitors</h4>
              {report.campaignRows.map((item) => <BarRow key={item.label} label={item.label} value={item.value} max={Math.max(1, ...report.campaignRows.map((row) => row.value))} />)}
            </div>
          )}

          <div style={{ color: '#94a3b8', fontSize: '10px', textAlign: 'right' }}>
            {lastUpdated ? `Last refreshed ${lastUpdated.toLocaleString()}` : 'Not yet refreshed'} · Source: Supabase visitor_events
          </div>
        </>
      )}
    </div>
  );
}
