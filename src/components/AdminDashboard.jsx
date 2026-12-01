import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import FunnelAnalytics from './FunnelAnalytics';
import TestCentre from './admin/TestCentre';
import AdminServiceEnquiries from './admin/AdminServiceEnquiries';

const ADMIN_EMAIL = 'andell.ollivierre@gmail.com';

export default function AdminDashboard() {
  // ============================================================
  // THE RENTAL ZONE TT — ADMIN DASHBOARD
  //
  // PROJECT CHECKPOINT — PROMOTIONAL OFFER SYSTEM
  // ------------------------------------------------------------
  // IMPLEMENTED:
  // ✅ Supabase promotional_offers integration
  // ✅ One current promotional configuration row
  // ✅ Admin-controlled promotional price
  // ✅ Admin-controlled promotional hours
  // ✅ Admin-controlled promotion duration
  // ✅ Admin-controlled visitor countdown
  // ✅ Promotion expiry timestamp
  // ✅ Manual OFF restores normal pricing
  // ✅ Normal 2-hour baseline remains TT$650
  // ✅ Promo baseline remains 4 hours for TT$400
  //
  // FIXED IN THIS VERSION:
  // ✅ Previous ON/OFF action logic was reversed/confusing
  // ✅ Removed the separate ON/OFF dropdown
  // ✅ OFF now displays "Turn Offer ON"
  // ✅ ON now displays "Turn Offer OFF"
  // ✅ Toggle directly saves the new state to Supabase
  // ✅ UI updates from the saved database result
  // ✅ Success messages describe the actual action taken
  // ✅ Error messages identify the actual action that failed
  //
  // PRESERVED:
  // ✅ Authentication
  // ✅ Bookings
  // ✅ Booking conflict checking
  // ✅ WhatsApp confirmation
  // ✅ Financial ledger
  // ✅ Traffic analytics
  // ✅ Funnel analytics
  // ✅ Existing pricing/package logic
  // ✅ Existing dashboard layout
  //
  // FINANCE SYSTEM — DATABASE LAYER BUILT + VERIFIED
  // ------------------------------------------------------------
  // ✅ public.business_transactions created in Supabase
  // ✅ Row Level Security enabled
  // ✅ Admin-only SELECT / INSERT / UPDATE / DELETE policies verified
  // ✅ Existing bookings financial ledger preserved
  // ✅ Existing booking / promo / traffic / funnel logic preserved
  //
  // FINANCE DASHBOARD — THIS CHANGE
  // ------------------------------------------------------------
  // [x] Add Business Finance tab
  // [x] Read/write business_transactions
  // [x] Record income, expenses, ad spend, owner draws, tax payments, other
  // [x] Show recorded money in/out and net recorded movement
  // [x] Show booking-ledger realized revenue/reserves separately
  // [x] Add accountant-ready transaction list fields
  // [x] Keep transaction deletion admin-only through RLS
  // [x] Preserve all existing dashboard tabs and booking actions
  //
  // IMPORTANT ACCOUNTING RULE
  // ------------------------------------------------------------
  // Booking reserves (COGS / maintenance / tax provision) are allocations,
  // not automatically treated as cash expenses in business_transactions.
  // Completed booking revenue remains in bookings unless an actual cash
  // transaction is separately recorded. This prevents double-counting.
  //
  // NEXT TEST:
  // ⏳ Build AdminDashboard and verify finance CRUD against live Supabase
  // ⏳ Add/verify a test transaction, then remove it
  // ============================================================

  // Authentication states
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(null);

  // Dashboard & Analytics states
  const [bookings, setBookings] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState('');
  const [activeTab, setActiveTab] = useState('bookings');

  // Filter and sort states
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date-asc');

  // ============================================================
  // PROMOTIONAL OFFER STATES
  // ============================================================

  const [promoOffer, setPromoOffer] = useState(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoSaving, setPromoSaving] = useState(false);
  const [promoMessage, setPromoMessage] = useState('');

  const [promoActive, setPromoActive] = useState(false);
  const [promoPrice, setPromoPrice] = useState('400');
  const [promoHours, setPromoHours] = useState('4');
  const [promoDuration, setPromoDuration] = useState('24');
  const [promoCountdown, setPromoCountdown] = useState('10');

  // ============================================================
  // BUSINESS FINANCE STATES
  // ============================================================

  const [financeTransactions, setFinanceTransactions] = useState([]);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeSaving, setFinanceSaving] = useState(false);
  const [financeMessage, setFinanceMessage] = useState('');

  const [financeForm, setFinanceForm] = useState({
    transaction_date: new Date().toISOString().slice(0, 10),
    transaction_type: 'expense',
    category: 'General Expense',
    amount: '',
    description: '',
    customer_vendor: '',
    payment_method: '',
    receipt_number: '',
    receipt_url: '',
    booking_id: '',
    is_tax_deductible: false,
    notes: ''
  });

  // Package lookup reference with reserves mapped
  const packages = {
    '2 Hours': {
      price: 650,
      deposit: 100,
      cogs: 35,
      maintenance: 10
    },
    '3 Hours': {
      price: 900,
      deposit: 100,
      cogs: 45,
      maintenance: 15
    },
    'Full Day / 8 Hours': {
      price: 1800,
      deposit: 100,
      cogs: 220,
      maintenance: 40
    }
  };

  // ============================================================
  // AUTH SESSION
  // ============================================================

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // ============================================================
  // FETCH DASHBOARD DATA WHEN AUTHENTICATED
  // ============================================================

  useEffect(() => {
    if (session) {
      fetchDashboardData();
      fetchPromotionalOffer();
      fetchFinanceTransactions();
    }
  }, [session]);

  // ============================================================
  // LOGIN
  // ============================================================

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError(null);

    if (
      email.trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()
    ) {
      setLoginError('Access denied. Unauthorized account.');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setLoginError(error.message);
    }
  };

  // ============================================================
  // FETCH PROMOTIONAL OFFER
  // ============================================================

  const fetchPromotionalOffer = async () => {
    setPromoLoading(true);

    try {
      const { data, error } = await supabase
        .from('promotional_offers')
        .select('*')
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setPromoOffer(data);

        setPromoActive(Boolean(data.offer_active));

        setPromoPrice(
          String(data.offer_price ?? 400)
        );

        setPromoHours(
          String(data.offer_hours ?? 4)
        );

        setPromoCountdown(
          String(data.countdown_seconds ?? 10)
        );

        if (data.offer_duration_hours) {
          setPromoDuration(
            String(data.offer_duration_hours)
          );
        }
      } else {
        // No promotional row exists yet.
        // Keep the default configuration in local state.
        setPromoOffer(null);
        setPromoActive(false);
        setPromoPrice('400');
        setPromoHours('4');
        setPromoDuration('24');
        setPromoCountdown('10');
      }
    } catch (err) {
      console.error(
        'Error fetching promotional offer:',
        err
      );

      setPromoMessage(
        `❌ Failed to load promotional offer settings: ${
          err.message || 'Unknown error'
        }`
      );
    } finally {
      setPromoLoading(false);
    }
  };

  // ============================================================
  // SAVE PROMOTIONAL SETTINGS / TOGGLE OFFER
  //
  // IMPORTANT:
  // This function now explicitly toggles the CURRENT state.
  //
  // OFF -> ON
  // ON  -> OFF
  //
  // The button text always describes the ACTION that will happen,
  // not the current state.
  // ============================================================

  const handleTogglePromotionalOffer = async () => {
    setPromoSaving(true);
    setPromoMessage('');

    try {
      const price = Number(promoPrice);
      const hours = Number(promoHours);
      const durationHours = Number(promoDuration);
      const countdown = Number(promoCountdown);

      if (!Number.isFinite(price) || price < 0) {
        throw new Error(
          'Enter a valid promotional price.'
        );
      }

      if (!Number.isFinite(hours) || hours <= 0) {
        throw new Error(
          'Enter valid promotional hours.'
        );
      }

      if (
        !Number.isFinite(durationHours) ||
        durationHours <= 0
      ) {
        throw new Error(
          'Enter a valid promotion duration.'
        );
      }

      if (
        !Number.isFinite(countdown) ||
        countdown <= 0 ||
        countdown > 300
      ) {
        throw new Error(
          'Countdown must be between 1 and 300 seconds.'
        );
      }

      // The important fix:
      // The next state is the opposite of the CURRENT state.
      const nextActive = !promoActive;

      const now = new Date();

      const endsAt = nextActive
        ? new Date(
            now.getTime() +
              durationHours * 60 * 60 * 1000
          ).toISOString()
        : null;

      const payload = {
        offer_active: nextActive,
        offer_price: price,
        offer_hours: hours,
        offer_duration_hours: durationHours,
        offer_ends_at: endsAt,
        countdown_seconds: countdown,
        activated_at: nextActive
          ? now.toISOString()
          : null,
        updated_by: session?.user?.id || null
      };

      let result;

      if (promoOffer?.id) {
        result = await supabase
          .from('promotional_offers')
          .update(payload)
          .eq('id', promoOffer.id)
          .select()
          .single();
      } else {
        result = await supabase
          .from('promotional_offers')
          .insert(payload)
          .select()
          .single();
      }

      if (result.error) {
        throw result.error;
      }

      // Use the actual saved database result.
      setPromoOffer(result.data);
      setPromoActive(
        Boolean(result.data.offer_active)
      );

      setPromoPrice(
        String(result.data.offer_price ?? price)
      );

      setPromoHours(
        String(result.data.offer_hours ?? hours)
      );

      setPromoDuration(
        String(
          result.data.offer_duration_hours ??
            durationHours
        )
      );

      setPromoCountdown(
        String(
          result.data.countdown_seconds ??
            countdown
        )
      );

      if (result.data.offer_active) {
        setPromoMessage(
          `✅ Promotional offer is now ON: ${result.data.offer_hours} hours for TT$${result.data.offer_price}.`
        );
      } else {
        setPromoMessage(
          '✅ Promotional offer is now OFF. Normal pricing is active.'
        );
      }
    } catch (err) {
      console.error(
        'Error toggling promotional offer:',
        err
      );

      setPromoMessage(
        `❌ Failed to ${
          promoActive
            ? 'turn off'
            : 'turn on'
        } the promotional offer: ${
          err.message || 'Unknown error'
        }`
      );
    } finally {
      setPromoSaving(false);
    }
  };

  // ============================================================
  // BUSINESS FINANCE — FETCH / SAVE
  // ============================================================

  const fetchFinanceTransactions = async () => {
    setFinanceLoading(true);

    try {
      const { data, error } = await supabase
        .from('business_transactions')
        .select('*')
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      setFinanceTransactions(data || []);
    } catch (err) {
      console.error('Error fetching business transactions:', err);
      setFinanceMessage(
        `❌ Failed to load finance records: ${err.message || 'Unknown error'}`
      );
    } finally {
      setFinanceLoading(false);
    }
  };

  const handleFinanceFormChange = (field, value) => {
    setFinanceForm((current) => ({
      ...current,
      [field]: value
    }));
  };

  const handleSaveFinanceTransaction = async (e) => {
    e.preventDefault();
    setFinanceSaving(true);
    setFinanceMessage('');

    try {
      const amount = Number(financeForm.amount);

      if (!financeForm.transaction_date) {
        throw new Error('Select a transaction date.');
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Enter a valid transaction amount.');
      }

      if (!financeForm.category.trim()) {
        throw new Error('Enter a transaction category.');
      }

      const payload = {
        transaction_date: financeForm.transaction_date,
        transaction_type: financeForm.transaction_type,
        category: financeForm.category.trim(),
        amount,
        description: financeForm.description.trim() || null,
        customer_vendor: financeForm.customer_vendor.trim() || null,
        payment_method: financeForm.payment_method.trim() || null,
        receipt_number: financeForm.receipt_number.trim() || null,
        receipt_url: financeForm.receipt_url.trim() || null,
        booking_id: financeForm.booking_id || null,
        is_tax_deductible: Boolean(financeForm.is_tax_deductible),
        notes: financeForm.notes.trim() || null,
        created_by: session?.user?.id || null
      };

      const { data, error } = await supabase
        .from('business_transactions')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;

      setFinanceTransactions((current) => [data, ...current]);

      setFinanceForm({
        transaction_date: new Date().toISOString().slice(0, 10),
        transaction_type: 'expense',
        category: 'General Expense',
        amount: '',
        description: '',
        customer_vendor: '',
        payment_method: '',
        receipt_number: '',
        receipt_url: '',
        booking_id: '',
        is_tax_deductible: false,
        notes: ''
      });

      setFinanceMessage('✅ Finance transaction recorded.');
    } catch (err) {
      console.error('Error saving business transaction:', err);
      setFinanceMessage(
        `❌ Failed to record transaction: ${err.message || 'Unknown error'}`
      );
    } finally {
      setFinanceSaving(false);
    }
  };

  const handleDeleteFinanceTransaction = async (transactionId) => {
    const confirmed = window.confirm(
      'Delete this finance transaction? This cannot be undone.'
    );

    if (!confirmed) return;

    setFinanceMessage('');

    const { error } = await supabase
      .from('business_transactions')
      .delete()
      .eq('id', transactionId);

    if (error) {
      console.error('Error deleting business transaction:', error);
      setFinanceMessage(
        `❌ Failed to delete transaction: ${error.message || 'Unknown error'}`
      );
      return;
    }

    setFinanceTransactions((current) =>
      current.filter((transaction) => transaction.id !== transactionId)
    );

    setFinanceMessage('✅ Finance transaction deleted.');
  };

  // ============================================================
  // FETCH BOOKINGS + VISITORS
  // ============================================================

  const fetchDashboardData = async () => {
    setLoading(true);

    try {
      const [
        bookingsRes,
        visitorsRes
      ] = await Promise.all([
        supabase
          .from('bookings')
          .select('*')
          .order('event_date', {
            ascending: true
          }),

        supabase
          .from('page_visits')
          .select('*')
          .order('visited_at', {
            ascending: false
          })
      ]);

      if (bookingsRes.error) {
        throw bookingsRes.error;
      }

      if (visitorsRes.error) {
        throw visitorsRes.error;
      }

      setBookings(
        bookingsRes.data || []
      );

      setVisitors(
        visitorsRes.data || []
      );
    } catch (err) {
      console.error(
        'Error fetching dashboard metrics:',
        err
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // UPDATE BOOKING STATUS
  // ============================================================

  const updateStatus = async (
    id,
    newStatus,
    currentBooking
  ) => {
    setActionMessage('');

    if (newStatus === 'Confirmed') {
      const {
        data: confirmedBookings,
        error: fetchError
      } = await supabase
        .from('bookings')
        .select('*')
        .eq(
          'event_date',
          currentBooking.event_date
        )
        .eq('status', 'Confirmed')
        .neq('id', id);

      if (
        !fetchError &&
        confirmedBookings
      ) {
        const hasConflict =
          confirmedBookings.some((b) => {
            return (
              currentBooking.start_time <
                b.end_time &&
              currentBooking.end_time >
                b.start_time
            );
          });

        if (hasConflict) {
          setActionMessage(
            `❌ Cannot confirm: Time conflict with another confirmed booking on ${currentBooking.event_date}!`
          );

          return false;
        }
      }
    }

    const { error } = await supabase
      .from('bookings')
      .update({
        status: newStatus
      })
      .eq('id', id);

    if (error) {
      console.error(
        'Error updating status:',
        error.message
      );

      setActionMessage(
        '❌ Failed to update booking status.'
      );

      return false;
    }

    fetchDashboardData();

    return true;
  };

  // ============================================================
  // CONFIRM BOOKING + WHATSAPP
  // ============================================================

  const handleConfirmAndMessage = async (
    booking
  ) => {
    const success =
      await updateStatus(
        booking.id,
        'Confirmed',
        booking
      );

    if (!success) return;

    const cleanPhone =
      (booking.phone || '')
        .replace(/[^0-9]/g, '');

    const formatTime = (time) => {
      if (!time) return '';
      const [hours, minutes] = String(time).split(':');
      const hour = Number(hours);
      const suffix = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${minutes} ${suffix}`;
    };

    const message =
      encodeURIComponent(
        `Hi ${
          booking.customer_name ||
          booking.client_name ||
          'Valued Client'
        }! 🎉 Your booking for The Rental Zone LTD on ${booking.event_date} (${formatTime(booking.start_time)} - ${formatTime(booking.end_time)}) is now fully CONFIRMED. Payment of TT$${booking.total_price} will be made on delivery. We look forward to bringing the fun.`
      );

    window.open(
      `https://wa.me/${cleanPhone}?text=${message}`,
      '_blank'
    );
  };

  // ============================================================
  // COMPLETE BOOKING + FINANCIAL LEDGER
  // ============================================================

  const handleMarkCompleted = async (
    booking
  ) => {
    setActionMessage('');

    const pkgName =
      booking.package_type ||
      '2 Hours';

    const pkgInfo =
      packages[pkgName] || {
        price: 650,
        deposit: 100,
        cogs: 35,
        maintenance: 10
      };

    const totalPrice =
      booking.total_price ||
      pkgInfo.price;

    const cogs = pkgInfo.cogs;
    const maintenance =
      pkgInfo.maintenance;

    const ownerDraw =
      totalPrice -
      (cogs + maintenance);

    const financialSplit = {
      gross_collected: totalPrice,
      security_deposit:
        pkgInfo.deposit,
      taxable_revenue: totalPrice,
      cogs_reserve: cogs,
      maintenance_reserve:
        maintenance,
      tax_provision: 0.0,
      owner_draw: ownerDraw
    };

    const { error } =
      await supabase
        .from('bookings')
        .update({
          status: 'Completed',
          ...financialSplit
        })
        .eq('id', booking.id);

    if (error) {
      console.error(
        'Error completing booking:',
        error.message
      );

      setActionMessage(
        '❌ Failed to update booking and financial ledger.'
      );
    } else {
      fetchDashboardData();

      setActionMessage(
        `✅ Job marked Completed & financial split logged for ${
          booking.customer_name ||
          booking.client_name ||
          'Client'
        }!`
      );
    }
  };

  // ============================================================
  // AUTH LOADING
  // ============================================================

  if (authLoading) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '50px',
          fontFamily: 'system-ui'
        }}
      >
        Loading portal...
      </div>
    );
  }

  // ============================================================
  // ACCESS CONTROL
  // ============================================================

  if (
    session &&
    session.user?.email?.toLowerCase() !==
      ADMIN_EMAIL.toLowerCase()
  ) {
    supabase.auth.signOut();

    return (
      <div
        style={{
          textAlign: 'center',
          padding: '50px',
          fontFamily: 'system-ui'
        }}
      >
        <h2
          style={{
            color: '#dc2626'
          }}
        >
          ⛔ Access Denied
        </h2>

        <p>
          This admin dashboard is strictly
          restricted to the owner.
        </p>

        <button
          onClick={() =>
            window.location.reload()
          }
          style={{
            marginTop: '10px',
            padding: '8px 16px',
            background: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer'
          }}
        >
          Back to Login
        </button>
      </div>
    );
  }

  // ============================================================
  // LOGIN SCREEN
  // ============================================================

  if (!session) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '80vh',
          fontFamily:
            'system-ui, sans-serif'
        }}
      >
        <form
          onSubmit={handleLogin}
          style={{
            background: 'white',
            padding: '30px',
            borderRadius: '16px',
            border:
              '1px solid #e2e8f0',
            boxShadow:
              '0 4px 12px rgba(0,0,0,0.05)',
            width: '100%',
            maxWidth: '360px'
          }}
        >
          <h2
            style={{
              fontSize: '20px',
              fontWeight: 'bold',
              marginBottom: '8px',
              color: '#0f172a',
              textAlign: 'center'
            }}
          >
            🔒 Owner Admin Login
          </h2>

          <p
            style={{
              fontSize: '13px',
              color: '#64748b',
              marginBottom: '20px',
              textAlign: 'center'
            }}
          >
            Enter your credentials to view
            management controls.
          </p>

          <div
            style={{
              marginBottom: '12px'
            }}
          >
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 'bold',
                color: '#475569',
                marginBottom: '4px'
              }}
            >
              Email
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border:
                  '1px solid #cbd5e1',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div
            style={{
              marginBottom: '20px'
            }}
          >
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 'bold',
                color: '#475569',
                marginBottom: '4px'
              }}
            >
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border:
                  '1px solid #cbd5e1',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <button
            type="submit"
            style={{
              width: '100%',
              background: '#2563eb',
              color: 'white',
              padding: '12px',
              borderRadius: '8px',
              border: 'none',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Sign In
          </button>

          {loginError && (
            <p
              style={{
                color: '#dc2626',
                fontSize: '12px',
                marginTop: '12px',
                textAlign: 'center'
              }}
            >
              {loginError}
            </p>
          )}
        </form>
      </div>
    );
  }

  // ============================================================
  // ANALYTICS CALCULATIONS
  // ============================================================

  const liveVisitors =
    visitors.filter(
      (v) => !v.is_test
    );

  const liveBookings =
    bookings.filter(
      (b) => !b.is_test
    );

  const totalVisitorsCount =
    liveVisitors.length;

  const totalBookingsCount =
    liveBookings.length;

  const conversionRate =
    totalVisitorsCount > 0
      ? (
          (totalBookingsCount /
            totalVisitorsCount) *
          100
        ).toFixed(1)
      : '0.0';

  const confirmedCount =
    liveBookings.filter(
      (b) =>
        (b.status || 'Pending') ===
        'Confirmed'
    ).length;

  const pendingCount =
    liveBookings.filter(
      (b) =>
        (b.status || 'Pending') ===
          'Pending' ||
        b.status ===
          'Pending Deposit'
    ).length;

  const pipelineTotal =
    liveBookings.reduce(
      (sum, booking) => {
        if (
          booking.status ===
          'Cancelled'
        ) {
          return sum;
        }

        const pkgName =
          booking.package_type ||
          '2 Hours';

        const pkgInfo =
          packages[pkgName] || {
            price: 650
          };

        return (
          sum +
          (booking.total_price ||
            pkgInfo.price)
        );
      },
      0
    );

  const confirmedRevenue =
    liveBookings.reduce(
      (sum, booking) => {
        if (
          booking.status ===
          'Confirmed'
        ) {
          const pkgName =
            booking.package_type ||
            '2 Hours';

          const pkgInfo =
            packages[pkgName] || {
              price: 650
            };

          return (
            sum +
            (booking.total_price ||
              pkgInfo.price)
          );
        }

        return sum;
      },
      0
    );

  const completedBookings =
    liveBookings.filter(
      (b) =>
        b.status === 'Completed'
    );

  const realizedRevenue =
    completedBookings.reduce(
      (sum, b) =>
        sum +
        (b.gross_collected || 0),
      0
    );

  const totalMaintenanceReserve =
    completedBookings.reduce(
      (sum, b) =>
        sum +
        (b.maintenance_reserve ||
          0),
      0
    );

  const totalCogsReserve =
    completedBookings.reduce(
      (sum, b) =>
        sum +
        (b.cogs_reserve || 0),
      0
    );

  const totalOwnerDraw =
    completedBookings.reduce(
      (sum, b) =>
        sum +
        (b.owner_draw || 0),
      0
    );

  // ============================================================
  // BUSINESS FINANCE CALCULATIONS
  // ============================================================

  const isOwnerContribution = (transaction) =>
    transaction.transaction_type === 'income' &&
    String(transaction.category || '').trim().toLowerCase() === 'owner contribution';

  const financeIncome = financeTransactions
    .filter((transaction) =>
      transaction.transaction_type === 'income' && !isOwnerContribution(transaction)
    )
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  const financeOwnerContributions = financeTransactions
    .filter(isOwnerContribution)
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  // Owner-funded expenses are recorded for bookkeeping, but they did not
  // use company cash and must not reduce the company's available balance.
  const isOwnerFundedExpense = (transaction) =>
    ['expense', 'ad_spend'].includes(transaction.transaction_type) &&
    ['owner paid personally', 'paid personally by owner'].includes(
      String(transaction.payment_method || '').trim().toLowerCase()
    );

  // Owner contributions and owner-paid expenses are tracked separately.
  // Neither changes the company's cash balance because the money never
  // entered or left the company.
  const financeOutflows = financeTransactions
    .filter((transaction) =>
      ['expense', 'ad_spend', 'owner_draw', 'tax_payment', 'other'].includes(
        transaction.transaction_type
      ) && !isOwnerFundedExpense(transaction)
    )
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  const financeAdSpend = financeTransactions
    .filter((transaction) => transaction.transaction_type === 'ad_spend')
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  const financeOwnerDraws = financeTransactions
    .filter((transaction) => transaction.transaction_type === 'owner_draw')
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  const financeTaxPayments = financeTransactions
    .filter((transaction) => transaction.transaction_type === 'tax_payment')
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  const financeNetRecorded = financeIncome - financeOutflows;

  const financeTaxDeductible = financeTransactions
    .filter((transaction) => transaction.is_tax_deductible)
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);

  // ============================================================
  // TRAFFIC AGGREGATIONS
  // ============================================================

  const trafficBreakdown =
    liveVisitors.reduce(
      (acc, visit) => {
        const source =
          visit.traffic_source ||
          'direct';

        acc[source] =
          (acc[source] || 0) + 1;

        return acc;
      },
      {}
    );

  const deviceBreakdown = {};

  liveBookings.forEach(
    (b) => {
      const dev =
        b.device_type ||
        'Unknown';

      deviceBreakdown[dev] =
        (deviceBreakdown[dev] || 0) +
        1;
    }
  );

  // ============================================================
  // FILTER AND SORT BOOKINGS
  // ============================================================

  const filteredBookings =
    bookings.filter((b) => {
      const bookingStatus =
        b.status || 'Pending';

      if (
        statusFilter ===
          'Pending' &&
        bookingStatus !==
          'Pending' &&
        bookingStatus !==
          'Pending Deposit'
      ) {
        return false;
      }

      if (
        statusFilter !==
          'All' &&
        statusFilter !==
          'Pending' &&
        bookingStatus
          .toLowerCase() !==
          statusFilter.toLowerCase()
      ) {
        return false;
      }

      if (
        sourceFilter !==
          'All' &&
        (
          b.traffic_source ||
          'direct'
        ).toLowerCase() !==
          sourceFilter.toLowerCase()
      ) {
        return false;
      }

      return true;
    });

  const sortedBookings =
    [...filteredBookings].sort(
      (a, b) => {
        if (
          sortBy ===
          'date-asc'
        ) {
          return (
            new Date(
              a.event_date || 0
            ) -
            new Date(
              b.event_date || 0
            )
          );
        }

        if (
          sortBy ===
          'date-desc'
        ) {
          return (
            new Date(
              b.event_date || 0
            ) -
            new Date(
              a.event_date || 0
            )
          );
        }

        if (
          sortBy ===
          'name'
        ) {
          return (
            (
              a.customer_name ||
              a.client_name ||
              ''
            ).localeCompare(
              b.customer_name ||
                b.client_name ||
                ''
            )
          );
        }

        return 0;
      }
    );

  // ============================================================
  // LOADING SCREEN
  // ============================================================

  if (loading) {
    return (
      <div
        style={{
          padding: '40px',
          textAlign: 'center',
          fontFamily:
            'system-ui, sans-serif',
          color: '#64748b'
        }}
      >
        Loading live analytics and
        bookings...
      </div>
    );
  }

  // ============================================================
  // MAIN DASHBOARD
  // ============================================================

  return (
    <div
      style={{
        width: '100%',
        padding: '16px',
        fontFamily:
          'system-ui, sans-serif',
        color: '#0f172a',
        boxSizing: 'border-box',
        maxWidth: '900px',
        margin: '0 auto'
      }}
    >
      {/* ========================================================
          HEADER
      ======================================================== */}

      <div
        style={{
          display: 'flex',
          justifyContent:
            'space-between',
          alignItems: 'center',
          marginBottom: '20px'
        }}
      >
        <h2
          style={{
            fontSize: '20px',
            fontWeight: '800',
            margin: 0,
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          🛡️ Rental Zone Admin & Ledger
        </h2>

        <div
          style={{
            display: 'flex',
            gap: '8px'
          }}
        >
          <button
            onClick={() => {
              fetchDashboardData();
              fetchPromotionalOffer();
              fetchFinanceTransactions();
            }}
            style={{
              background: '#2563eb',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Refresh
          </button>

          <button
            onClick={() =>
              supabase.auth.signOut()
            }
            style={{
              background: '#ef4444',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
              fontSize: '13px'
            }}
          >
            Sign Out
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          style={{
            padding:
              '10px 14px',
            background: '#f8fafc',
            border:
              '1px solid #cbd5e1',
            borderRadius: '8px',
            marginBottom: '16px',
            fontSize: '13px',
            fontWeight: 'bold',
            color: '#0f172a'
          }}
        >
          {actionMessage}
        </div>
      )}

      {/* ========================================================
          TOP METRICS
      ======================================================== */}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
          marginBottom: '20px'
        }}
      >
        <div
          style={{
            background: 'white',
            padding: '16px',
            borderRadius: '12px',
            border:
              '1px solid #e2e8f0',
            boxShadow:
              '0 2px 8px rgba(0,0,0,0.02)'
          }}
        >
          <span
            style={{
              display: 'block',
              fontSize: '11px',
              fontWeight: 'bold',
              color: '#64748b',
              textTransform:
                'uppercase',
              marginBottom: '4px'
            }}
          >
            Confirmed Revenue
          </span>

          <span
            style={{
              fontSize: '22px',
              fontWeight: '800',
              color: '#16a34a'
            }}
          >
            TT${confirmedRevenue}
          </span>
        </div>

        <div
          style={{
            background: 'white',
            padding: '16px',
            borderRadius: '12px',
            border:
              '1px solid #e2e8f0',
            boxShadow:
              '0 2px 8px rgba(0,0,0,0.02)'
          }}
        >
          <span
            style={{
              display: 'block',
              fontSize: '11px',
              fontWeight: 'bold',
              color: '#64748b',
              textTransform:
                'uppercase',
              marginBottom: '4px'
            }}
          >
            Pipeline Total
          </span>

          <span
            style={{
              fontSize: '22px',
              fontWeight: '800',
              color: '#0f172a'
            }}
          >
            TT${pipelineTotal}
          </span>
        </div>

        <div
          style={{
            background: 'white',
            padding: '16px',
            borderRadius: '12px',
            border:
              '1px solid #e2e8f0',
            boxShadow:
              '0 2px 8px rgba(0,0,0,0.02)'
          }}
        >
          <span
            style={{
              display: 'block',
              fontSize: '11px',
              fontWeight: 'bold',
              color: '#64748b',
              textTransform:
                'uppercase',
              marginBottom: '4px'
            }}
          >
            Active / Confirmed
          </span>

          <span
            style={{
              fontSize: '22px',
              fontWeight: '800',
              color: '#2563eb'
            }}
          >
            {confirmedCount}{' '}
            <span
              style={{
                fontSize: '14px',
                color: '#64748b',
                fontWeight:
                  'normal'
              }}
            >
              / {totalBookingsCount}
            </span>
          </span>
        </div>

        <div
          style={{
            background: 'white',
            padding: '16px',
            borderRadius: '12px',
            border:
              '1px solid #e2e8f0',
            boxShadow:
              '0 2px 8px rgba(0,0,0,0.02)'
          }}
        >
          <span
            style={{
              display: 'block',
              fontSize: '11px',
              fontWeight: 'bold',
              color: '#64748b',
              textTransform:
                'uppercase',
              marginBottom: '4px'
            }}
          >
            Pending Deposits
          </span>

          <span
            style={{
              fontSize: '22px',
              fontWeight: '800',
              color: '#d97706'
            }}
          >
            {pendingCount}
          </span>
        </div>
      </div>

      {/* ========================================================
          REALIZED FINANCIAL LEDGER
      ======================================================== */}

      <div
        style={{
          background: 'white',
          borderRadius: '16px',
          border:
            '1px solid #e2e8f0',
          padding: '16px',
          marginBottom: '20px',
          boxShadow:
            '0 4px 12px rgba(0,0,0,0.03)'
        }}
      >
        <h3
          style={{
            fontSize: '14px',
            fontWeight: 'bold',
            color: '#0f172a',
            margin:
              '0 0 12px 0',
            textTransform:
              'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          📊 Realized Financial Ledger (
          {completedBookings.length}{' '}
          Completed Jobs)
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '10px'
          }}
        >
          <div
            style={{
              background: '#f8fafc',
              padding: '12px',
              borderRadius: '8px',
              border:
                '1px solid #e2e8f0'
            }}
          >
            <span
              style={{
                color: '#64748b',
                fontSize: '11px',
                display: 'block',
                textTransform:
                  'uppercase',
                fontWeight:
                  'bold'
              }}
            >
              Realized Revenue
            </span>

            <strong
              style={{
                color: '#0f172a',
                fontSize: '16px'
              }}
            >
              TT${realizedRevenue}
            </strong>
          </div>

          <div
            style={{
              background: '#f8fafc',
              padding: '12px',
              borderRadius: '8px',
              border:
                '1px solid #e2e8f0'
            }}
          >
            <span
              style={{
                color: '#64748b',
                fontSize: '11px',
                display: 'block',
                textTransform:
                  'uppercase',
                fontWeight:
                  'bold'
              }}
            >
              Maintenance Reserve
            </span>

            <strong
              style={{
                color: '#0284c7',
                fontSize: '16px'
              }}
            >
              TT$
              {
                totalMaintenanceReserve
              }
            </strong>
          </div>

          <div
            style={{
              background: '#f8fafc',
              padding: '12px',
              borderRadius: '8px',
              border:
                '1px solid #e2e8f0'
            }}
          >
            <span
              style={{
                color: '#64748b',
                fontSize: '11px',
                display: 'block',
                textTransform:
                  'uppercase',
                fontWeight:
                  'bold'
              }}
            >
              Operations / Fuel (COGS)
            </span>

            <strong
              style={{
                color: '#d97706',
                fontSize: '16px'
              }}
            >
              TT${totalCogsReserve}
            </strong>
          </div>

          <div
            style={{
              background: '#f8fafc',
              padding: '12px',
              borderRadius: '8px',
              border:
                '1px solid #e2e8f0'
            }}
          >
            <span
              style={{
                color: '#64748b',
                fontSize: '11px',
                display: 'block',
                textTransform:
                  'uppercase',
                fontWeight:
                  'bold'
              }}
            >
              Owner Take-Home Draw
            </span>

            <strong
              style={{
                color: '#166534',
                fontSize: '16px'
              }}
            >
              TT${totalOwnerDraw}
            </strong>
          </div>
        </div>
      </div>

      {/* ========================================================
          PROMOTIONAL OFFER CONTROLS
          FIXED: ON/OFF ACTION LOGIC
      ======================================================== */}

      <div
        style={{
          background: 'white',
          borderRadius: '16px',
          border:
            '1px solid #e2e8f0',
          padding: '20px',
          marginBottom: '20px',
          boxShadow:
            '0 4px 12px rgba(0,0,0,0.03)'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent:
              'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '16px'
          }}
        >
          <div>
            <h3
              style={{
                fontSize: '15px',
                fontWeight: 'bold',
                color: '#0f172a',
                margin: 0
              }}
            >
              🎯 Promotional Offer
            </h3>

            <p
              style={{
                fontSize: '12px',
                color: '#64748b',
                margin:
                  '4px 0 0'
              }}
            >
              Control temporary offers
              without changing the site
              code.
            </p>
          </div>

          <div
            style={{
              padding:
                '5px 10px',
              borderRadius:
                '999px',
              fontSize: '11px',
              fontWeight: 'bold',
              background:
                promoActive
                  ? '#dcfce7'
                  : '#f1f5f9',
              color:
                promoActive
                  ? '#166534'
                  : '#64748b'
            }}
          >
            {promoActive
              ? 'OFFER ACTIVE'
              : 'OFFER OFF'}
          </div>
        </div>

        {promoLoading ? (
          <p
            style={{
              fontSize: '13px',
              color: '#64748b'
            }}
          >
            Loading promotional
            settings...
          </p>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '12px'
              }}
            >
              {/* PRICE */}

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    fontWeight:
                      'bold',
                    color: '#64748b',
                    marginBottom:
                      '5px',
                    textTransform:
                      'uppercase'
                  }}
                >
                  Offer Price
                </label>

                <input
                  type="number"
                  min="0"
                  step="1"
                  value={promoPrice}
                  onChange={(e) =>
                    setPromoPrice(
                      e.target.value
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius:
                      '8px',
                    border:
                      '1px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing:
                      'border-box'
                  }}
                />
              </div>

              {/* HOURS */}

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    fontWeight:
                      'bold',
                    color: '#64748b',
                    marginBottom:
                      '5px',
                    textTransform:
                      'uppercase'
                  }}
                >
                  Offer Hours
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={promoHours}
                  onChange={(e) =>
                    setPromoHours(
                      e.target.value
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius:
                      '8px',
                    border:
                      '1px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing:
                      'border-box'
                  }}
                />
              </div>

              {/* DURATION */}

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    fontWeight:
                      'bold',
                    color: '#64748b',
                    marginBottom:
                      '5px',
                    textTransform:
                      'uppercase'
                  }}
                >
                  Promotion Duration
                </label>

                <select
                  value={promoDuration}
                  onChange={(e) =>
                    setPromoDuration(
                      e.target.value
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius:
                      '8px',
                    border:
                      '1px solid #cbd5e1',
                    fontSize: '13px'
                  }}
                >
                  <option value="6">
                    6 hours
                  </option>

                  <option value="12">
                    12 hours
                  </option>

                  <option value="24">
                    24 hours
                  </option>

                  <option value="48">
                    48 hours
                  </option>

                  <option value="72">
                    72 hours
                  </option>

                  <option value="96">
                    4 days
                  </option>

                  <option value="168">
                    7 days
                  </option>
                </select>
              </div>

              {/* COUNTDOWN */}

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    fontWeight:
                      'bold',
                    color: '#64748b',
                    marginBottom:
                      '5px',
                    textTransform:
                      'uppercase'
                  }}
                >
                  Visitor Countdown
                </label>

                <input
                  type="number"
                  min="1"
                  max="300"
                  value={promoCountdown}
                  onChange={(e) =>
                    setPromoCountdown(
                      e.target.value
                    )
                  }
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius:
                      '8px',
                    border:
                      '1px solid #cbd5e1',
                    fontSize: '13px',
                    boxSizing:
                      'border-box'
                  }}
                />
              </div>
            </div>

            {/* CURRENT OFFER */}

            {promoOffer?.offer_active &&
              promoOffer?.offer_ends_at && (
                <div
                  style={{
                    marginTop: '14px',
                    padding:
                      '10px 12px',
                    background:
                      '#f0fdf4',
                    border:
                      '1px solid #bbf7d0',
                    borderRadius:
                      '8px',
                    fontSize: '12px',
                    color: '#166534'
                  }}
                >
                  <strong>
                    Current offer:
                  </strong>{' '}
                  {
                    promoOffer.offer_hours
                  }{' '}
                  hours for TT$
                  {
                    promoOffer.offer_price
                  }

                  <br />

                  <strong>
                    Ends:
                  </strong>{' '}
                  {new Date(
                    promoOffer.offer_ends_at
                  ).toLocaleString()}
                </div>
              )}

            {/* ==================================================
                TOGGLE ACTION

                OFF  -> Turn Offer ON
                ON   -> Turn Offer OFF

                This button describes the ACTION,
                not the current state.
            ================================================== */}

            <div
              style={{
                marginTop: '14px',
                display: 'flex',
                gap: '10px',
                alignItems:
                  'center',
                flexWrap: 'wrap'
              }}
            >
              <button
                onClick={
                  handleTogglePromotionalOffer
                }
                disabled={promoSaving}
                style={{
                  background:
                    promoActive
                      ? '#ef4444'
                      : '#16a34a',
                  color: 'white',
                  border: 'none',
                  padding:
                    '10px 16px',
                  borderRadius:
                    '8px',
                  fontSize: '13px',
                  fontWeight:
                    'bold',
                  cursor:
                    promoSaving
                      ? 'not-allowed'
                      : 'pointer',
                  opacity:
                    promoSaving
                      ? 0.7
                      : 1
                }}
              >
                {promoSaving
                  ? 'Saving...'
                  : promoActive
                    ? '⛔ Turn Offer OFF'
                    : '🚀 Turn Offer ON'}
              </button>

              {promoMessage && (
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight:
                      'bold',
                    color:
                      promoMessage.startsWith(
                        '✅'
                      )
                        ? '#166534'
                        : '#b91c1c'
                  }}
                >
                  {promoMessage}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Separate QA action — keep it outside the existing dashboard tabs. */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
        <button
          onClick={() => setActiveTab('test')}
          style={{
            background: activeTab === 'test' ? '#0f172a' : '#eef2ff',
            color: activeTab === 'test' ? 'white' : '#3730a3',
            border: '1px solid #c7d2fe',
            padding: '9px 15px',
            borderRadius: '9px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '13px'
          }}
        >
          🧪 Open Test Centre
        </button>
      </div>

      {/* ========================================================
          TAB SWITCHER — VERTICAL NAVIGATION
      ======================================================== */}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: '9px',
          width: '100%',
          maxWidth: '380px',
          marginBottom: '20px',
          padding: '12px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '14px'
        }}
      >
        <button
          onClick={() => setActiveTab('bookings')}
          style={{
            background: activeTab === 'bookings' ? '#0f172a' : 'white',
            color: activeTab === 'bookings' ? 'white' : '#334155',
            border: activeTab === 'bookings' ? '1px solid #0f172a' : '1px solid #e2e8f0',
            padding: '13px 16px',
            borderRadius: '10px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px',
            textAlign: 'left',
            width: '100%',
            boxShadow: activeTab === 'bookings' ? '0 3px 8px rgba(15,23,42,0.12)' : 'none'
          }}
        >
          📋 Bookings & Management
        </button>

        <button
          onClick={() => setActiveTab('service-enquiries')}
          style={{
            background: activeTab === 'service-enquiries' ? '#0f172a' : 'white',
            color: activeTab === 'service-enquiries' ? 'white' : '#334155',
            border: activeTab === 'service-enquiries' ? '1px solid #0f172a' : '1px solid #e2e8f0',
            padding: '13px 16px',
            borderRadius: '10px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px',
            textAlign: 'left',
            width: '100%',
            boxShadow: activeTab === 'service-enquiries' ? '0 3px 8px rgba(15,23,42,0.12)' : 'none'
          }}
        >
          🧾 Service Enquiries
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          style={{
            background: activeTab === 'analytics' ? '#0f172a' : 'white',
            color: activeTab === 'analytics' ? 'white' : '#334155',
            border: activeTab === 'analytics' ? '1px solid #0f172a' : '1px solid #e2e8f0',
            padding: '13px 16px',
            borderRadius: '10px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px',
            textAlign: 'left',
            width: '100%',
            boxShadow: activeTab === 'analytics' ? '0 3px 8px rgba(15,23,42,0.12)' : 'none'
          }}
        >
          📊 Traffic & Analytics
        </button>

        <button
          onClick={() => setActiveTab('finance')}
          style={{
            background: activeTab === 'finance' ? '#0f172a' : 'white',
            color: activeTab === 'finance' ? 'white' : '#334155',
            border: activeTab === 'finance' ? '1px solid #0f172a' : '1px solid #e2e8f0',
            padding: '13px 16px',
            borderRadius: '10px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px',
            textAlign: 'left',
            width: '100%',
            boxShadow: activeTab === 'finance' ? '0 3px 8px rgba(15,23,42,0.12)' : 'none'
          }}
        >
          💰 Business Finance
        </button>

        <button
          onClick={() => setActiveTab('funnel')}
          style={{
            background: activeTab === 'funnel' ? '#0f172a' : 'white',
            color: activeTab === 'funnel' ? 'white' : '#334155',
            border: activeTab === 'funnel' ? '1px solid #0f172a' : '1px solid #e2e8f0',
            padding: '13px 16px',
            borderRadius: '10px',
            fontWeight: 'bold',
            cursor: 'pointer',
            fontSize: '14px',
            textAlign: 'left',
            width: '100%',
            boxShadow: activeTab === 'funnel' ? '0 3px 8px rgba(15,23,42,0.12)' : 'none'
          }}
        >
          📉 Funnel & Drop-Offs
        </button>
      </div>

      {/* ========================================================
          CONDITIONAL TAB VIEW
      ======================================================== */}

      {activeTab === 'test' ? (
        <TestCentre session={session} />
      ) : activeTab === 'service-enquiries' ? (
        <AdminServiceEnquiries />
      ) : activeTab ===
      'analytics' ? (
        <div
          style={{
            display: 'flex',
            flexDirection:
              'column',
            gap: '20px'
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              marginBottom:
                '10px'
            }}
          >
            <div
              style={{
                background:
                  'white',
                padding:
                  '16px',
                borderRadius:
                  '12px',
                border:
                  '1px solid #e2e8f0'
              }}
            >
              <span
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  textTransform:
                    'uppercase',
                  marginBottom:
                    '4px'
                }}
              >
                Total Visitors
              </span>

              <span
                style={{
                  fontSize:
                    '24px',
                  fontWeight:
                    '800',
                  color:
                    '#0f172a'
                }}
              >
                {
                  totalVisitorsCount
                }
              </span>
            </div>

            <div
              style={{
                background:
                  'white',
                padding:
                  '16px',
                borderRadius:
                  '12px',
                border:
                  '1px solid #e2e8f0'
              }}
            >
              <span
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  textTransform:
                    'uppercase',
                  marginBottom:
                    '4px'
                }}
              >
                Total Bookings
              </span>

              <span
                style={{
                  fontSize:
                    '24px',
                  fontWeight:
                    '800',
                  color:
                    '#2563eb'
                }}
              >
                {
                  totalBookingsCount
                }
              </span>
            </div>

            <div
              style={{
                background:
                  'white',
                padding:
                  '16px',
                borderRadius:
                  '12px',
                border:
                  '1px solid #e2e8f0'
              }}
            >
              <span
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  textTransform:
                    'uppercase',
                  marginBottom:
                    '4px'
                }}
              >
                Conversion Rate
              </span>

              <span
                style={{
                  fontSize:
                    '24px',
                  fontWeight:
                    '800',
                  color:
                    '#16a34a'
                }}
              >
                {conversionRate}%
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px'
            }}
          >
            <div
              style={{
                background:
                  'white',
                borderRadius:
                  '16px',
                border:
                  '1px solid #e2e8f0',
                padding:
                  '20px',
                boxShadow:
                  '0 4px 12px rgba(0,0,0,0.03)'
              }}
            >
              <h3
                style={{
                  fontSize:
                    '15px',
                  fontWeight:
                    'bold',
                  color:
                    '#0f172a',
                  marginBottom:
                    '14px',
                  textTransform:
                    'uppercase'
                }}
              >
                🌐 Traffic Sources
              </h3>

              {Object.keys(
                trafficBreakdown
              ).length === 0 ? (
                <p
                  style={{
                    fontSize:
                      '13px',
                    color:
                      '#64748b',
                    margin: 0
                  }}
                >
                  No visitor traffic
                  recorded yet.
                </p>
              ) : (
                <div
                  style={{
                    display:
                      'flex',
                    flexDirection:
                      'column',
                    gap: '8px'
                  }}
                >
                  {Object.entries(
                    trafficBreakdown
                  ).map(
                    ([
                      source,
                      count
                    ]) => (
                      <div
                        key={
                          source
                        }
                        style={{
                          display:
                            'flex',
                          justifyContent:
                            'space-between',
                          padding:
                            '10px 12px',
                          background:
                            '#f8fafc',
                          borderRadius:
                            '8px',
                          border:
                            '1px solid #f1f5f9'
                        }}
                      >
                        <span
                          style={{
                            textTransform:
                              'capitalize',
                            fontWeight:
                              '600',
                            fontSize:
                              '14px',
                            color:
                              '#334155'
                          }}
                        >
                          {
                            source
                          }
                        </span>

                        <span
                          style={{
                            fontWeight:
                              'bold',
                            fontSize:
                              '14px',
                            color:
                              '#0f172a'
                          }}
                        >
                          {count}{' '}
                          visits
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            <div
              style={{
                background:
                  'white',
                borderRadius:
                  '16px',
                border:
                  '1px solid #e2e8f0',
                padding:
                  '20px',
                boxShadow:
                  '0 4px 12px rgba(0,0,0,0.03)'
              }}
            >
              <h3
                style={{
                  fontSize:
                    '15px',
                  fontWeight:
                    'bold',
                  color:
                    '#0f172a',
                  marginBottom:
                    '14px',
                  textTransform:
                    'uppercase'
                }}
              >
                📱 Device Types
              </h3>

              {Object.keys(
                deviceBreakdown
              ).length === 0 ? (
                <p
                  style={{
                    fontSize:
                      '13px',
                    color:
                      '#64748b',
                    margin: 0
                  }}
                >
                  No device data
                  recorded yet.
                </p>
              ) : (
                <div
                  style={{
                    display:
                      'flex',
                    flexDirection:
                      'column',
                    gap: '8px'
                  }}
                >
                  {Object.entries(
                    deviceBreakdown
                  ).map(
                    ([
                      device,
                      count
                    ]) => (
                      <div
                        key={
                          device
                        }
                        style={{
                          display:
                            'flex',
                          justifyContent:
                            'space-between',
                          padding:
                            '10px 12px',
                          background:
                            '#f8fafc',
                          borderRadius:
                            '8px',
                          border:
                            '1px solid #f1f5f9'
                        }}
                      >
                        <span
                          style={{
                            fontWeight:
                              '600',
                            fontSize:
                              '14px',
                            color:
                              '#334155'
                          }}
                        >
                          {
                            device
                          }
                        </span>

                        <span
                          style={{
                            fontWeight:
                              'bold',
                            fontSize:
                              '14px',
                            color:
                              '#0f172a'
                          }}
                        >
                          {count}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeTab ===
        'finance' ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            <h3
              style={{
                fontSize: '16px',
                fontWeight: 'bold',
                margin: '0 0 6px',
                color: '#0f172a'
              }}
            >
              💰 Business Finance
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: '12px',
                color: '#64748b'
              }}
            >
              Record owner funding as Income with category “Owner Contribution”. For an expense paid personally by the owner, record the expense and set Payment Method to “Owner Paid Personally”. Both remain visible in the books but are excluded from the company cash balance because company funds were not used. Net Recorded shows company income less company-paid outflows. Booking reserves remain separate allocations.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '10px'
            }}
          >
            {[
              ['Sales / Other Income', financeIncome, '#166534'],
              ['Owner Contributions', financeOwnerContributions, '#0369a1'],
              ['Money Out', financeOutflows, '#b91c1c'],
              ['Net Recorded', financeNetRecorded, financeNetRecorded >= 0 ? '#166534' : '#b91c1c'],
              ['Ad Spend', financeAdSpend, '#7c3aed'],
              ['Owner Draws', financeOwnerDraws, '#0369a1'],
              ['Tax Payments', financeTaxPayments, '#d97706']
            ].map(([label, value, color]) => (
              <div
                key={label}
                style={{
                  background: 'white',
                  padding: '14px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0'
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    color: '#64748b',
                    textTransform: 'uppercase',
                    marginBottom: '4px'
                  }}
                >
                  {label}
                </span>
                <strong
                  style={{
                    fontSize: '18px',
                    color
                  }}
                >
                  TT${value.toFixed(2)}
                </strong>
              </div>
            ))}
          </div>

          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            <h3
              style={{
                fontSize: '15px',
                fontWeight: 'bold',
                margin: '0 0 14px',
                color: '#0f172a'
              }}
            >
              ➕ Record Business Transaction
            </h3>

            <form
              onSubmit={handleSaveFinanceTransaction}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '10px'
              }}
            >
              {[
                ['Date', 'transaction_date', 'date'],
                ['Amount (TT$)', 'amount', 'number'],
                ['Category', 'category', 'text'],
                ['Description', 'description', 'text'],
                ['Customer / Vendor', 'customer_vendor', 'text'],
                ['Payment Method', 'payment_method', 'text'],
                ['Receipt Number', 'receipt_number', 'text'],
                ['Receipt URL', 'receipt_url', 'url']
              ].map(([label, field, type]) => (
                <div key={field}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '10px',
                      fontWeight: 'bold',
                      color: '#64748b',
                      marginBottom: '4px',
                      textTransform: 'uppercase'
                    }}
                  >
                    {label}
                  </label>
                  <input
                    type={type}
                    min={field === 'amount' ? '0.01' : undefined}
                    step={field === 'amount' ? '0.01' : undefined}
                    placeholder={field === 'payment_method' ? 'e.g. Owner Paid Personally' : undefined}
                    value={financeForm[field]}
                    onChange={(e) =>
                      handleFinanceFormChange(field, e.target.value)
                    }
                    required={['transaction_date', 'amount', 'category'].includes(field)}
                    style={{
                      width: '100%',
                      padding: '9px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      boxSizing: 'border-box',
                      fontSize: '13px'
                    }}
                  />
                </div>
              ))}

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    color: '#64748b',
                    marginBottom: '4px',
                    textTransform: 'uppercase'
                  }}
                >
                  Transaction Type
                </label>
                <select
                  value={financeForm.transaction_type}
                  onChange={(e) =>
                    handleFinanceFormChange('transaction_type', e.target.value)
                  }
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px'
                  }}
                >
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                  <option value="ad_spend">Ad Spend</option>
                  <option value="owner_draw">Owner Draw</option>
                  <option value="tax_payment">Tax Payment</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    color: '#64748b',
                    marginBottom: '4px',
                    textTransform: 'uppercase'
                  }}
                >
                  Notes
                </label>
                <textarea
                  value={financeForm.notes}
                  onChange={(e) =>
                    handleFinanceFormChange('notes', e.target.value)
                  }
                  rows="3"
                  style={{
                    width: '100%',
                    padding: '9px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    boxSizing: 'border-box',
                    fontSize: '13px',
                    resize: 'vertical'
                  }}
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: '#334155'
                }}
              >
                <input
                  type="checkbox"
                  checked={financeForm.is_tax_deductible}
                  onChange={(e) =>
                    handleFinanceFormChange('is_tax_deductible', e.target.checked)
                  }
                />
                Tax-deductible
              </label>

              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button
                  type="submit"
                  disabled={financeSaving}
                  style={{
                    width: '100%',
                    background: '#0f172a',
                    color: 'white',
                    border: 'none',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    cursor: financeSaving ? 'not-allowed' : 'pointer',
                    opacity: financeSaving ? 0.7 : 1
                  }}
                >
                  {financeSaving ? 'Saving...' : 'Record Transaction'}
                </button>
              </div>
            </form>

            {financeMessage && (
              <div
                style={{
                  marginTop: '12px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  color: financeMessage.startsWith('✅') ? '#166534' : '#b91c1c'
                }}
              >
                {financeMessage}
              </div>
            )}
          </div>

          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                marginBottom: '12px'
              }}
            >
              <div>
                <h3
                  style={{
                    fontSize: '15px',
                    fontWeight: 'bold',
                    margin: 0,
                    color: '#0f172a'
                  }}
                >
                  🧾 Transaction / Receipt Log
                </h3>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '11px',
                    color: '#64748b'
                  }}
                >
                  {financeTransactions.length} recorded transaction(s) • Tax-deductible total: TT${financeTaxDeductible.toFixed(2)}
                </p>
              </div>

              <button
                type="button"
                onClick={fetchFinanceTransactions}
                disabled={financeLoading}
                style={{
                  background: '#2563eb',
                  color: 'white',
                  border: 'none',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  cursor: financeLoading ? 'not-allowed' : 'pointer'
                }}
              >
                {financeLoading ? 'Loading...' : 'Refresh Finance'}
              </button>
            </div>

            {financeTransactions.length === 0 ? (
              <p
                style={{
                  fontSize: '13px',
                  color: '#64748b',
                  margin: 0
                }}
              >
                No business transactions recorded yet.
              </p>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                {financeTransactions.map((transaction) => {
                  const isIncome = transaction.transaction_type === 'income';

                  return (
                    <div
                      key={transaction.id}
                      style={{
                        padding: '12px',
                        background: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div>
                          <strong
                            style={{
                              fontSize: '13px',
                              color: '#0f172a'
                            }}
                          >
                            {transaction.category}
                          </strong>
                          <div
                            style={{
                              fontSize: '11px',
                              color: '#64748b',
                              marginTop: '3px'
                            }}
                          >
                            {transaction.transaction_date} • {isOwnerContribution(transaction) ? 'owner contribution' : transaction.transaction_type.replace('_', ' ')}
                            {transaction.customer_vendor ? ` • ${transaction.customer_vendor}` : ''}
                          </div>
                          {transaction.description && (
                            <div
                              style={{
                                fontSize: '12px',
                                color: '#475569',
                                marginTop: '4px'
                              }}
                            >
                              {transaction.description}
                            </div>
                          )}
                          {(transaction.receipt_number || transaction.receipt_url) && (
                            <div
                              style={{
                                fontSize: '11px',
                                color: '#64748b',
                                marginTop: '4px'
                              }}
                            >
                              Receipt: {transaction.receipt_number || 'No number'}
                              {transaction.receipt_url ? ` • ${transaction.receipt_url}` : ''}
                            </div>
                          )}
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <strong
                            style={{
                              color: isIncome ? '#166534' : '#b91c1c',
                              fontSize: '14px'
                            }}
                          >
                            {isIncome ? '+' : '-'}TT${Number(transaction.amount || 0).toFixed(2)}
                          </strong>
                          <br />
                          <button
                            type="button"
                            onClick={() => handleDeleteFinanceTransaction(transaction.id)}
                            style={{
                              marginTop: '6px',
                              background: 'transparent',
                              color: '#b91c1c',
                              border: 'none',
                              padding: 0,
                              fontSize: '11px',
                              fontWeight: 'bold',
                              cursor: 'pointer'
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            style={{
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '12px',
              padding: '14px',
              fontSize: '12px',
              color: '#1e3a8a'
            }}
          >
            <strong>Booking ledger reference:</strong> Completed booking revenue is TT${realizedRevenue.toFixed(2)}. Current booking reserves are TT${(totalCogsReserve + totalMaintenanceReserve).toFixed(2)}. These values come from <code>bookings</code> and are intentionally not inserted into <code>business_transactions</code> automatically, preventing double-counting.
          </div>
        </div>
      ) : activeTab ===
        'funnel' ? (
        <FunnelAnalytics />
      ) : (
        /* ======================================================
           BOOKINGS & MANAGEMENT VIEW
        ====================================================== */

        <div
          style={{
            display: 'flex',
            flexDirection:
              'column',
            gap: '20px'
          }}
        >
          {/* FILTERS */}

          <div
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap:
                'wrap',
              background:
                'white',
              padding:
                '14px',
              borderRadius:
                '12px',
              border:
                '1px solid #e2e8f0'
            }}
          >
            <div
              style={{
                flex: '1',
                minWidth:
                  '140px'
              }}
            >
              <label
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  marginBottom:
                    '4px',
                  textTransform:
                    'uppercase'
                }}
              >
                Filter Status
              </label>

              <select
                value={
                  statusFilter
                }
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value
                  )
                }
                style={{
                  width:
                    '100%',
                  padding:
                    '8px',
                  borderRadius:
                    '8px',
                  border:
                    '1px solid #cbd5e1',
                  fontSize:
                    '13px'
                }}
              >
                <option value="All">
                  All Statuses
                </option>

                <option value="Pending">
                  Pending Deposit
                </option>

                <option value="Confirmed">
                  Confirmed
                </option>

                <option value="Completed">
                  Completed
                </option>

                <option value="Cancelled">
                  Cancelled
                </option>
              </select>
            </div>

            <div
              style={{
                flex: '1',
                minWidth:
                  '140px'
              }}
            >
              <label
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  marginBottom:
                    '4px',
                  textTransform:
                    'uppercase'
                }}
              >
                Traffic Source
              </label>

              <select
                value={
                  sourceFilter
                }
                onChange={(e) =>
                  setSourceFilter(
                    e.target.value
                  )
                }
                style={{
                  width:
                    '100%',
                  padding:
                    '8px',
                  borderRadius:
                    '8px',
                  border:
                    '1px solid #cbd5e1',
                  fontSize:
                    '13px'
                }}
              >
                <option value="All">
                  All Sources
                </option>

                <option value="direct">
                  Direct / Organic
                </option>

                <option value="instagram">
                  Instagram
                </option>

                <option value="tiktok">
                  TikTok
                </option>

                <option value="google">
                  Google Ads
                </option>
              </select>
            </div>

            <div
              style={{
                flex: '1',
                minWidth:
                  '140px'
              }}
            >
              <label
                style={{
                  display:
                    'block',
                  fontSize:
                    '11px',
                  fontWeight:
                    'bold',
                  color:
                    '#64748b',
                  marginBottom:
                    '4px',
                  textTransform:
                    'uppercase'
                }}
              >
                Sort By
              </label>

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value
                  )
                }
                style={{
                  width:
                    '100%',
                  padding:
                    '8px',
                  borderRadius:
                    '8px',
                  border:
                    '1px solid #cbd5e1',
                  fontSize:
                    '13px'
                }}
              >
                <option value="date-asc">
                  Event Date (Earliest
                  First)
                </option>

                <option value="date-desc">
                  Event Date (Latest
                  First)
                </option>

                <option value="name">
                  Customer Name
                </option>
              </select>
            </div>
          </div>

          {/* BOOKINGS */}

          <div
            style={{
              background:
                'white',
              borderRadius:
                '16px',
              border:
                '1px solid #e2e8f0',
              padding:
                '20px',
              boxShadow:
                '0 4px 12px rgba(0,0,0,0.03)'
            }}
          >
            <h3
              style={{
                fontSize:
                  '16px',
                fontWeight:
                  'bold',
                color:
                  '#0f172a',
                marginBottom:
                  '14px'
              }}
            >
              📝 Manage Bookings (
              {
                sortedBookings.length
              }
              )
            </h3>

            {sortedBookings.length ===
            0 ? (
              <p
                style={{
                  fontSize:
                    '13px',
                  color:
                    '#64748b',
                  margin: 0
                }}
              >
                No bookings match
                the selected filters.
              </p>
            ) : (
              <div
                style={{
                  display:
                    'flex',
                  flexDirection:
                    'column',
                  gap: '12px'
                }}
              >
                {sortedBookings.map(
                  (booking) => {
                    const currentStatus =
                      booking.status ||
                      'Pending';

                    const badgeBg =
                      currentStatus ===
                      'Confirmed'
                        ? '#dcfce7'
                        : currentStatus ===
                          'Completed'
                        ? '#e0f2fe'
                        : currentStatus ===
                          'Cancelled'
                        ? '#fee2e2'
                        : '#fef3c7';

                    const badgeColor =
                      currentStatus ===
                      'Confirmed'
                        ? '#166534'
                        : currentStatus ===
                          'Completed'
                        ? '#0369a1'
                        : currentStatus ===
                          'Cancelled'
                        ? '#991b1b'
                        : '#d97706';

                    const pkgName =
                      booking.package_type ||
                      '2 Hours';

                    const pkgInfo =
                      packages[
                        pkgName
                      ] || {
                        price: 650,
                        deposit: 100
                      };

                    const totalPrice =
                      booking.total_price ||
                      pkgInfo.price;

                    const amountDue =
                      totalPrice;

                    return (
                      <div
                        key={
                          booking.id ||
                          booking.created_at
                        }
                        style={{
                          padding:
                            '14px',
                          background:
                            '#f8fafc',
                          borderRadius:
                            '10px',
                          border:
                            '1px solid #e2e8f0',
                          display:
                            'flex',
                          flexDirection:
                            'column',
                          gap: '10px'
                        }}
                      >
                        <div
                          style={{
                            display:
                              'flex',
                            justifyContent:
                              'space-between',
                            alignItems:
                              'flex-start',
                            flexWrap:
                              'wrap',
                            gap: '8px'
                          }}
                        >
                          <div>
                            <div
                              style={{
                                fontWeight:
                                  'bold',
                                fontSize:
                                  '15px',
                                color:
                                  '#0f172a'
                              }}
                            >
                              {booking.customer_name ||
                                booking.client_name ||
                                'Unnamed Client'}
                            </div>

                            <div
                              style={{
                                fontSize:
                                  '13px',
                                color:
                                  '#475569',
                                marginTop:
                                  '4px'
                              }}
                            >
                              📞{' '}
                              <strong>
                                Phone:
                              </strong>{' '}
                              {booking.phone ||
                                'No phone'}{' '}
                              &nbsp;&nbsp;&nbsp;
                              📅{' '}
                              <strong>
                                Date:
                              </strong>{' '}
                              {booking.event_date ||
                                'Date not set'}
                            </div>

                            <div
                              style={{
                                fontSize:
                                  '13px',
                                color:
                                  '#475569',
                                marginTop:
                                  '2px'
                              }}
                            >
                              ⏰{' '}
                              <strong>
                                Time:
                              </strong>{' '}
                              {booking.start_time ||
                                '??'}{' '}
                              -{' '}
                              {booking.end_time ||
                                '??'}{' '}
                              ({pkgName})
                            </div>

                            <div
                              style={{
                                fontSize:
                                  '13px',
                                color:
                                  '#475569',
                                marginTop:
                                  '2px'
                              }}
                            >
                              📍{' '}
                              <strong>
                                Address:
                              </strong>{' '}
                              {booking.address ||
                                'Not specified'}{' '}
                              &nbsp;&nbsp;&nbsp;
                              💰{' '}
                              <strong>
                                Total:
                              </strong>{' '}
                              TT$
                              {
                                totalPrice
                              }{' '}
                              (Due on Delivery: TT$
                              {
                                amountDue
                              }){' '}
                              &nbsp;&nbsp;&nbsp;
                              📢{' '}
                              <strong>
                                Source:
                              </strong>{' '}
                              {booking.traffic_source ||
                                'direct'}
                            </div>
                          </div>

                          <div>
                            <span
                              style={{
                                background:
                                  badgeBg,
                                color:
                                  badgeColor,
                                padding:
                                  '4px 8px',
                                borderRadius:
                                  '6px',
                                fontSize:
                                  '11px',
                                fontWeight:
                                  'bold',
                                textTransform:
                                  'uppercase'
                              }}
                            >
                              {
                                currentStatus
                              }
                            </span>
                          </div>
                        </div>

                        {/* MANAGEMENT ACTIONS */}

                        <div
                          style={{
                            display:
                              'flex',
                            gap: '8px',
                            flexWrap:
                              'wrap',
                            paddingTop:
                              '8px',
                            borderTop:
                              '1px solid #e2e8f0'
                          }}
                        >
                          {currentStatus !==
                            'Confirmed' && (
                            <button
                              onClick={() =>
                                handleConfirmAndMessage(
                                  booking
                                )
                              }
                              style={{
                                background:
                                  '#16a34a',
                                color:
                                  'white',
                                border:
                                  'none',
                                padding:
                                  '6px 10px',
                                borderRadius:
                                  '6px',
                                fontSize:
                                  '12px',
                                fontWeight:
                                  'bold',
                                cursor:
                                  'pointer'
                              }}
                            >
                              ✅ Verify &
                              WhatsApp Confirm
                            </button>
                          )}

                          {currentStatus !==
                            'Completed' && (
                            <button
                              onClick={() =>
                                handleMarkCompleted(
                                  booking
                                )
                              }
                              style={{
                                background:
                                  '#0284c7',
                                color:
                                  'white',
                                border:
                                  'none',
                                padding:
                                  '6px 10px',
                                borderRadius:
                                  '6px',
                                fontSize:
                                  '12px',
                                fontWeight:
                                  'bold',
                                cursor:
                                  'pointer'
                              }}
                            >
                              🏁 Mark Completed &
                              Split Ledger
                            </button>
                          )}

                          {currentStatus !==
                            'Cancelled' && (
                            <button
                              onClick={() =>
                                updateStatus(
                                  booking.id,
                                  'Cancelled',
                                  booking
                                )
                              }
                              style={{
                                background:
                                  '#ef4444',
                                color:
                                  'white',
                                border:
                                  'none',
                                padding:
                                  '6px 10px',
                                borderRadius:
                                  '6px',
                                fontSize:
                                  '12px',
                                fontWeight:
                                  'bold',
                                cursor:
                                  'pointer'
                              }}
                            >
                              ❌ Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}