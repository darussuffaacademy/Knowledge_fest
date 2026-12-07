import React, { useState, useEffect, useMemo } from 'react';
import { useFirebase } from '../hooks/useFirebase';
import { TABS } from '../constants';
import { Settings } from '../types';
import {
  Sun, Moon, Laptop, ArrowLeft, AlertCircle, CheckCircle2, Lock, Eye, EyeOff, LogOut
} from 'lucide-react';
import InstallPwaButton from '../components/InstallPwaButton';
import AmbientBackground from '../components/AmbientBackground';
import QRScannerModal from '../components/QRScannerModal';
import { PaintbrushIllustration, EaselIllustration } from '../components/LandingArtwork';

interface LandingPageProps {
  theme: 'light' | 'dark' | 'system';
  toggleTheme: (theme: 'light' | 'dark' | 'system') => void;
  settings: Settings;
}

const HERO_LINES = ['Explore your', 'Event Here'];

const HERO_SPARKS = [
  { tx: '-34px', ty: '-36px', color: '#C8192A', size: 7, delay: '40ms' },
  { tx: '48px', ty: '-42px', color: '#104EA3', size: 6, delay: '90ms' },
  { tx: '130px', ty: '-38px', color: '#F59E0B', size: 7, delay: '130ms' },
  { tx: '235px', ty: '-32px', color: '#C8192A', size: 6, delay: '180ms' },
  { tx: '310px', ty: '-22px', color: '#10B981', size: 7, delay: '220ms' },
  { tx: '-26px', ty: '28px', color: '#F59E0B', size: 6, delay: '160ms' },
  { tx: '95px', ty: '44px', color: '#104EA3', size: 7, delay: '260ms' },
  { tx: '215px', ty: '48px', color: '#C8192A', size: 6, delay: '320ms' },
  { tx: '305px', ty: '26px', color: '#104EA3', size: 7, delay: '360ms' },
];

const HeroBurstHeading: React.FC = () => {
  const [burstKey, setBurstKey] = useState(0);
  let charIndex = 0;

  return (
    <h1
      aria-label="Explore your Event Here"
      onClick={() => setBurstKey((k) => k + 1)}
      title="Click to replay burst"
      className="relative overflow-visible text-5xl sm:text-6xl lg:text-[68px] font-extrabold leading-[0.98] tracking-tight text-[#C8192A] dark:text-rose-500 mb-5 select-none cursor-pointer"
    >
      <span className="sr-only">Explore your Event Here</span>

      <span key={`sparks-${burstKey}`} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
        {HERO_SPARKS.map((sp, i) => (
          <span
            key={i}
            className="hero-burst-spark absolute left-8 top-6 rounded-full"
            style={
              {
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                backgroundColor: sp.color,
                '--spark-tx': sp.tx,
                '--spark-ty': sp.ty,
                animationDelay: sp.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </span>

      <span key={`letters-${burstKey}`} aria-hidden="true" className="block overflow-visible">
        {HERO_LINES.map((line, lineIdx) => {
          const words = line.split(' ');
          return (
            <span key={lineIdx} className="block overflow-visible">
              {words.map((word, wIdx) => (
                <React.Fragment key={wIdx}>
                  <span className="inline-block whitespace-nowrap overflow-visible">
                    {word.split('').map((ch, cIdx) => {
                      const idx = charIndex++;
                      const rot = (idx % 2 === 0 ? -1 : 1) * ((idx % 3 + 1) * 4);
                      return (
                        <span
                          key={cIdx}
                          className="hero-burst-char inline-block overflow-visible"
                          style={
                            {
                              '--burst-rot': `${rot}deg`,
                              animationDelay: `${idx * 28}ms`,
                            } as React.CSSProperties
                          }
                        >
                          <span className="hero-letter-slot relative inline-block overflow-visible">
                            <span className="hero-letter-glyph inline-block will-change-transform">{ch}</span>
                          </span>
                        </span>
                      );
                    })}
                  </span>
                  {wIdx < words.length - 1 ? ' ' : null}
                </React.Fragment>
              ))}
            </span>
          );
        })}
      </span>

      <style>{`
        @keyframes heroBurstPop {
          0% {
            opacity: 0;
            transform: translate3d(0, 16px, 0) scale(0.15) rotate(var(--burst-rot, 0deg));
          }
          52% {
            opacity: 1;
            transform: translate3d(0, -8px, 0) scale(1.24) rotate(calc(var(--burst-rot, 0deg) * -0.35));
          }
          78% {
            opacity: 1;
            transform: translate3d(0, 2px, 0) scale(0.95) rotate(calc(var(--burst-rot, 0deg) * 0.12));
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
          }
        }
        @keyframes heroBurstSpark {
          0% {
            opacity: 0;
            transform: translate3d(0, 0, 0) scale(0.2);
          }
          25% {
            opacity: 0.95;
            transform: translate3d(calc(var(--spark-tx) * 0.45), calc(var(--spark-ty) * 0.45), 0) scale(1.15);
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--spark-tx), var(--spark-ty), 0) scale(0.25);
          }
        }
        .hero-burst-char {
          animation: heroBurstPop 680ms cubic-bezier(0.22, 1.4, 0.36, 1) both;
        }
        .hero-burst-spark {
          animation: heroBurstSpark 820ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .hero-letter-glyph {
          transition:
            transform 260ms cubic-bezier(0.22, 1.45, 0.36, 1),
            filter 220ms ease;
          transform-origin: center bottom;
        }
        .hero-letter-slot:hover {
          z-index: 20;
        }
        .hero-letter-slot:hover > .hero-letter-glyph {
          transform: translate3d(0, -12px, 0) scale(1.14);
          filter: drop-shadow(0 10px 8px rgba(200, 25, 42, 0.24));
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-burst-char,
          .hero-burst-spark {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
          .hero-burst-spark {
            display: none;
          }
          .hero-letter-glyph {
            transition: transform 150ms ease;
          }
          .hero-letter-slot:hover > .hero-letter-glyph {
            transform: translate3d(0, -6px, 0);
          }
        }
      `}</style>
    </h1>
  );
};

const StatBar: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="w-full rounded-full bg-[#C8192A] dark:bg-[#C21D2E] py-2.5 sm:py-3 px-6 text-center shadow-xs transition-transform duration-200 hover:scale-[1.005]">
    <p className="text-xl sm:text-2xl md:text-[26px] font-extrabold text-white tracking-tight leading-tight tabular-nums">
      {value} Total {label}
    </p>
  </div>
);

const LandingPage: React.FC<LandingPageProps> = ({ theme, toggleTheme, settings }) => {
  const { login, logout, firebaseUser, currentUser, state, hasPermission } = useFirebase();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showLoginView, setShowLoginView] = useState(false);
  const [pendingNavAfterLogin, setPendingNavAfterLogin] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isPendingUser = !!(firebaseUser && !currentUser);

  useEffect(() => {
    if (pendingNavAfterLogin && currentUser) {
      setPendingNavAfterLogin(false);
      setShowLoginView(false);
      window.location.hash = encodeURIComponent(TABS.DASHBOARD);
    }
  }, [pendingNavAfterLogin, currentUser]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      setPendingNavAfterLogin(true);
      await login(username, password, true);
    } catch {
      setPendingNavAfterLogin(false);
      setLoginError('Authorization failed. Check Operator ID and password.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const navigateTo = (tab: string) => {
    window.location.hash = encodeURIComponent(tab);
  };

  const handleChestDetected = (chest: string) => {
    setShowQRScanner(false);
    window.location.hash = `${encodeURIComponent(TABS.PARTICIPANT_PORTAL)}?chest=${encodeURIComponent(chest)}`;
  };

  const renderThemeIcon = () => {
    if (theme === 'light') return <Sun size={18} />;
    if (theme === 'dark') return <Moon size={18} />;
    return <Laptop size={18} />;
  };

  const cycleTheme = () => {
    toggleTheme(theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light');
  };

  const hp = settings.homePage || {};
  const badgeText = hp.badgeText !== undefined ? hp.badgeText : 'Being more than a being';
  const editionText = hp.editionText !== undefined ? hp.editionText : '2026 EDITION';
  const heroTitle = hp.heroTitle || settings.branding?.eventName || 'AMAZIO';
  const heroDescription =
    hp.heroDescription !== undefined
      ? hp.heroDescription
      : 'Welcome to the official management terminal for the Art Fest. Explore live results, schedules, and the creative studio through our public channels.';
  const portalTitle = hp.portalTitle || 'Operator Access';
  const portalSubtitle = hp.portalSubtitle || `Sign in to manage ${settings.branding?.eventName || 'AMAZIO Knowledge Fest'}.`;
  const showStats = hp.showStats !== false;
  const showDashboardBtn = hp.showLiveDashboardBtn !== false;
  const showProjectorBtn = hp.showLiveProjectorBtn !== false;
  const showStudioBtn = hp.showCreativeStudioBtn !== false;
  const customBanner = hp.customHeroBannerUrl;

  const activeTypographyUrl = useMemo(() => {
    if (customBanner) return customBanner;
    if (!settings.branding) return null;
    const isDarkMode =
      theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const { typographyUrl, typographyUrlLight, typographyUrlDark } = settings.branding;
    return isDarkMode ? typographyUrlDark || typographyUrl : typographyUrlLight || typographyUrl;
  }, [settings.branding, theme, customBanner]);

  const darkTypographyUrl = settings.branding?.typographyUrlDark || null;

  const stats = useMemo(() => {
    if (!state) return { participants: 0, declared: 0, items: 0, scheduled: 0 };
    const itemsList = state.items || [];
    const participantsList = state.participants || [];
    const scheduleList = state.schedule || [];
    const resultsList = state.results || [];
    const itemIds = new Set(itemsList.map((i) => i.id));
    return {
      participants: participantsList.length,
      items: itemsList.length,
      scheduled: scheduleList.length,
      declared: resultsList.filter((r) => r.status === 'Declared' && itemIds.has(r.itemId)).length,
    };
  }, [state]);

  const openOperatorAccess = () => {
    setLoginError('');
    setShowLoginView(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (showLoginView || isPendingUser) {
    return (
      <div className="relative min-h-screen bg-[#1A1614] text-white flex flex-col px-5 py-6 sm:px-8 font-sans overflow-hidden">
        <AmbientBackground forceDark />

        <div className="relative z-10">
          <button
            type="button"
            onClick={() => {
              setShowLoginView(false);
              setLoginError('');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/15 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-medium text-zinc-200 transition-all"
          >
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </button>
        </div>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-8">
          <div className="mb-7 flex items-center justify-center">
            {darkTypographyUrl ? (
              <img src={darkTypographyUrl} alt={heroTitle} className="h-10 sm:h-12 w-auto object-contain" />
            ) : (
              <div className="flex items-center gap-2.5 text-white">
                <img src="/icons/pwa-192x192.png" alt={heroTitle} className="w-8 h-8 rounded-lg object-contain" />
                <div className="text-left leading-none">
                  <span className="block text-lg font-extrabold tracking-tight uppercase">{heroTitle}</span>
                  <span className="block text-[9px] font-semibold tracking-[0.26em] text-zinc-400 uppercase mt-0.5">
                    {editionText}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="w-full max-w-[420px] bg-white dark:bg-[#1E1A18] rounded-[1.75rem] p-7 sm:p-9 shadow-2xl border border-black/5 dark:border-white/10 text-center">
            <div className="w-12 h-12 rounded-full bg-[#EEF2FA] dark:bg-[#385596]/20 text-[#385596] dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              {isPendingUser ? (
                <AlertCircle size={20} />
              ) : currentUser ? (
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Lock size={20} />
              )}
            </div>

            {isPendingUser ? (
              <>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-white tracking-tight">
                  Access Pending
                </h2>
                <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1.5 mb-7 leading-relaxed">
                  Registry entry for{' '}
                  <strong className="text-[#1C1917] dark:text-white">{firebaseUser?.email}</strong> is not yet authorized.
                </p>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full py-3.5 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-sm font-semibold shadow-xs transition-all flex items-center justify-center gap-2"
                >
                  <LogOut size={16} />
                  <span>Log Out</span>
                </button>
              </>
            ) : currentUser ? (
              <>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-white tracking-tight">
                  Already Signed In
                </h2>
                <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1.5 mb-7 leading-relaxed">
                  Active session detected for{' '}
                  <strong className="text-[#1C1917] dark:text-white">{currentUser.username}</strong>.
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo(TABS.DASHBOARD)}
                    className="w-full py-3.5 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-sm font-semibold shadow-xs transition-all"
                  >
                    Open Console
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full py-2.5 text-xs font-medium text-[#6B645E] hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 transition-colors"
                  >
                    Sign Out &amp; Exit
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-white tracking-tight">
                  {portalTitle}
                </h2>
                <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1.5 mb-7">{portalSubtitle}</p>

                <form onSubmit={handleLoginSubmit} className="space-y-4 text-left">
                  <div>
                    <label
                      htmlFor="operator-handle"
                      className="block text-xs font-semibold text-[#1C1917] dark:text-zinc-200 mb-1.5"
                    >
                      Operator ID
                    </label>
                    <input
                      id="operator-handle"
                      type="text"
                      placeholder="Enter operator handle"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-4 py-3 rounded-full bg-[#EEF4FF] dark:bg-zinc-900 border border-[#D4E2F7] dark:border-zinc-700 text-sm text-[#1C1917] dark:text-white placeholder:text-[#78716C] outline-none focus:ring-2 focus:ring-[#385596]/30 focus:border-[#385596] transition-all"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="operator-password"
                      className="block text-xs font-semibold text-[#1C1917] dark:text-zinc-200 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="operator-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-4 pr-11 py-3 rounded-full bg-[#EEF4FF] dark:bg-zinc-900 border border-[#D4E2F7] dark:border-zinc-700 text-sm text-[#1C1917] dark:text-white placeholder:text-[#78716C] outline-none focus:ring-2 focus:ring-[#385596]/30 focus:border-[#385596] transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B645E] hover:text-[#1C1917] dark:text-zinc-400 dark:hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400 pt-1">{loginError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full py-3.5 mt-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-sm font-semibold shadow-xs transition-all active:scale-[0.99] disabled:opacity-60"
                  >
                    {isLoggingIn ? 'Signing in...' : 'Login'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[#F7F4F0] dark:bg-[#09090b] text-[#1C1917] dark:text-white selection:bg-[#C8192A]/15 selection:text-[#C8192A] overflow-x-hidden font-sans transition-colors duration-300">
      <AmbientBackground />

      <div className="hidden md:block absolute left-0 top-[360px] lg:top-[270px] xl:top-[195px] w-28 lg:w-44 xl:w-64 2xl:w-72 z-20 pointer-events-none">
        <PaintbrushIllustration className="pointer-events-auto" />
      </div>

      {showQRScanner && <QRScannerModal onClose={() => setShowQRScanner(false)} onChestDetected={handleChestDetected} />}

      <nav
        className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-300 ${
          scrolled
            ? 'bg-[#F7F4F0]/90 dark:bg-[#09090b]/90 backdrop-blur-md border-b border-[#EAE4DD] dark:border-zinc-800 py-3.5'
            : 'bg-transparent py-5'
        }`}
      >
        <div className="w-full px-6 sm:px-10 lg:px-16 flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {activeTypographyUrl ? (
              <img src={activeTypographyUrl} alt={heroTitle} className="h-9 sm:h-10 w-auto object-contain" />
            ) : (
              <div className="flex items-center gap-2.5">
                <img src="/icons/pwa-192x192.png" alt={heroTitle} className="w-9 h-9 rounded-lg object-contain" />
                <span className="text-lg font-extrabold tracking-tight uppercase text-[#C8192A] dark:text-white">
                  {heroTitle}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <InstallPwaButton className="flex" />
            <button
              type="button"
              onClick={cycleTheme}
              className="p-2.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#1C1917] dark:text-zinc-300 transition-colors"
              title={`Current theme: ${theme}. Click to cycle.`}
            >
              {renderThemeIcon()}
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={() => navigateTo(TABS.DASHBOARD)}
                className="px-4 sm:px-6 py-2.5 bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider transition-all active:scale-95 shadow-xs whitespace-nowrap"
              >
                Open Console
              </button>
            ) : (
              <button
                type="button"
                onClick={openOperatorAccess}
                className="px-4 sm:px-6 py-2.5 bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider transition-all active:scale-95 shadow-xs whitespace-nowrap"
              >
                {portalTitle}
              </button>
            )}
          </div>
        </div>
      </nav>

      <section className="relative z-10 w-full pt-28 sm:pt-32 pb-8 sm:pb-12 px-6 sm:px-10">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-center gap-10 md:gap-14">
          <div className="w-full md:flex-1 max-w-[540px] text-left">
            {badgeText && (
              <p className="text-sm sm:text-base font-bold text-[#1C1917] dark:text-zinc-200 mb-2.5">{badgeText}</p>
            )}
            <HeroBurstHeading />
            {heroDescription && (
              <p className="text-xs sm:text-[13.5px] text-[#292524] dark:text-zinc-300 leading-relaxed max-w-[490px] mb-7">
                {heroDescription}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 sm:gap-x-7 gap-y-4 max-w-[520px]">
              {showDashboardBtn && (
                <button
                  type="button"
                  onClick={() => navigateTo(TABS.DASHBOARD)}
                  className="w-full px-4 py-2.5 rounded-full bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white text-xs font-medium text-center transition-all active:scale-95 shadow-xs whitespace-nowrap"
                >
                  Live Dashboard
                </button>
              )}
              {showProjectorBtn && (
                <button
                  type="button"
                  onClick={() => navigateTo(TABS.PROJECTOR)}
                  className="w-full px-4 py-2.5 rounded-full bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white text-xs font-medium text-center transition-all active:scale-95 shadow-xs whitespace-nowrap"
                >
                  Live Projector
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowQRScanner(true)}
                className="w-full px-4 py-2.5 rounded-full bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white text-xs font-medium text-center transition-all active:scale-95 shadow-xs whitespace-nowrap"
              >
                Participant Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (hasPermission(TABS.SCHEDULE)) {
                    navigateTo(TABS.SCHEDULE);
                  } else {
                    openOperatorAccess();
                  }
                }}
                className="w-full px-4 py-2.5 rounded-full bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white text-xs font-medium text-center transition-all active:scale-95 shadow-xs whitespace-nowrap"
              >
                Schedule
              </button>
              {showStudioBtn && (
                <button
                  type="button"
                  onClick={() => navigateTo(TABS.CREATIVE_STUDIO)}
                  className="w-full px-4 py-2.5 rounded-full bg-[#104EA3] hover:bg-[#0D418A] dark:bg-[#385596] dark:hover:bg-[#2E467D] text-white text-xs font-medium text-center transition-all active:scale-95 shadow-xs whitespace-nowrap"
                >
                  Studio
                </button>
              )}
            </div>
          </div>

          <div className="w-60 h-60 sm:w-72 sm:h-72 md:w-[300px] md:h-[300px] shrink-0 rounded-[2.25rem] bg-[#F7F6F4] dark:bg-zinc-900 shadow-[0_22px_48px_-10px_rgba(0,0,0,0.22)] border border-black/[0.03] dark:border-white/10 flex items-center justify-center p-6 sm:p-8">
            {activeTypographyUrl ? (
              <img src={activeTypographyUrl} alt={heroTitle} className="w-full h-full object-contain select-none" />
            ) : (
              <img src="/icons/pwa-512x512.png" alt={heroTitle} className="w-40 h-40 object-contain select-none" />
            )}
          </div>
        </div>
      </section>

      {showStats && (
        <section className="relative z-10 w-full max-w-[820px] mx-auto px-6 pt-2 pb-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
            <StatBar label="Delegates" value={stats.participants} />
            <StatBar label="Events" value={stats.items} />
            <StatBar label="Declared" value={stats.declared} />
            <StatBar label="Scheduled" value={stats.scheduled} />
          </div>
        </section>
      )}

      <div className="w-44 mx-auto pb-4 md:pb-0 md:mx-0 md:w-52 lg:w-64 xl:w-[270px] md:absolute md:right-16 lg:right-24 xl:right-32 md:bottom-6 lg:bottom-7 z-20 pointer-events-none">
        <EaselIllustration className="pointer-events-auto" />
      </div>

      <footer
        id="portal"
        className="relative z-10 mt-auto w-full border-t border-[#EAE4DD] dark:border-zinc-800 px-6 sm:px-10 lg:px-16 py-6 sm:py-8"
      >
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4">
          <a
            href="https://darussuffaacademyonline.web.app"
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-30 text-sm sm:text-base font-medium text-[#6B645E] dark:text-zinc-400 hover:text-[#104EA3] dark:hover:text-blue-400 transition-colors"
          >
            Powered by{' '}
            <span className="font-semibold text-[#1C1917] dark:text-zinc-200 underline decoration-[#104EA3]/40 underline-offset-4">
              Darusuffa Academy
            </span>
          </a>
          <button
            type="button"
            onClick={openOperatorAccess}
            className="relative z-30 text-lg sm:text-xl font-extrabold text-[#C8192A] dark:text-rose-400 hover:opacity-80 transition-opacity cursor-pointer"
          >
            {portalTitle}
          </button>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
