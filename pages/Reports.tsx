import {
  AlignJustify, Award, Book, CheckSquare, Calendar, File, FileCheck, FileText,
  Grid3X3, Layers, Printer, Square, Stamp, Trophy, UserSquare2, Crown,
  Settings2, Sparkles, X, Users, QrCode
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import ReactDOM from 'react-dom';
import Card from '../components/Card';
import ChestQRBadgeModal from '../components/ChestQRBadgeModal';
import ReportViewer from '../components/ReportViewer';
import { useFirebase } from '../hooks/useFirebase';
import { Item, ItemType, Participant, PerformanceType, ResultStatus } from '../types';

const CountBadge = ({ count, label = '' }: { count: number; label?: string }) => (
  <div className="absolute top-2 right-2 bg-amazio-secondary dark:bg-amazio-accent text-white dark:text-amazio-bg text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm z-10 border border-white dark:border-zinc-800 animate-in fade-in zoom-in duration-300">
    {count} {label}
  </div>
);

const ReportsPage: React.FC = () => {
  const { state, globalFilters, hasActionPermission } = useFirebase();
  const [reportContent, setReportContent] = useState<{ title: string; content: string; isSearchable: boolean; hideHeader?: boolean; hideFooter?: boolean } | null>(null);
  const [isPaginated, setIsPaginated] = useState(true);
  const [showEnrollmentMarks, setShowEnrollmentMarks] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isQrStudioOpen, setIsQrStudioOpen] = useState(false);

  const [showPrintHeader, setShowPrintHeader] = useState(state?.settings.reportSettings?.defaultShowHeader !== false);
  const [showPrintFooter, setShowPrintFooter] = useState(state?.settings.reportSettings?.defaultShowFooter !== false);

  const getTeamName = (id: string) => state?.teams.find(t => t.id === id)?.name || 'N/A';
  const getCategoryName = (id: string) => state?.categories.find(c => c.id === id)?.name || 'N/A';

  const parseTimeToMinutes = (timeStr: string): number => {
    if (!timeStr) return 9 * 60;
    const clean = timeStr.trim().toUpperCase();
    const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      let hours = parseInt(match12[1], 10);
      const minutes = parseInt(match12[2], 10);
      const period = match12[3].toUpperCase();
      if (period === 'PM' && hours < 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    }
    const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      const hours = parseInt(match24[1], 10);
      const minutes = parseInt(match24[2], 10);
      return hours * 60 + minutes;
    }
    return 9 * 60;
  };

  const formatMinutesToTime = (totalMinutes: number): string => {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    let hours = Math.floor(normalized / 60);
    const minutes = normalized % 60;
    const period = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    const strHours = hours < 10 ? `0${hours}` : `${hours}`;
    const strMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${strHours}:${strMinutes} ${period}`;
  };

  // --- Memoized Filtered Data ---

  const filteredTeams = useMemo(() => {
    if (!state) return [];
    const teamFilter = globalFilters?.teamId || [];
    return (state.teams || [])
      .filter(t => teamFilter.length === 0 || teamFilter.includes(t.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state, globalFilters?.teamId]);

  const filteredParticipants = useMemo(() => {
    if (!state) return [];
    const itemTypeFilter = globalFilters?.itemType || [];
    const categoryFilter = globalFilters?.categoryId || [];
    const teamFilter = globalFilters?.teamId || [];
    const itemFilter = globalFilters?.itemId || [];
    const perfFilter = globalFilters?.performanceType || [];

    const hasGZoneSelected = categoryFilter.some(catId => {
      const c = (state.categories || []).find(cat => cat.id === catId);
      return c && (c.isGeneralCategory || /g[\s_-]?zone|general/i.test(c.name));
    });

    return (state.participants || [])
      .filter(p => {
        const teamMatch = teamFilter.length === 0 || teamFilter.includes(p.teamId);
        const categoryMatch =
          categoryFilter.length === 0 ||
          hasGZoneSelected ||
          categoryFilter.includes(p.categoryId) ||
          (p.itemIds || []).some(id => {
            const item = (state.items || []).find(i => i.id === id);
            return item && categoryFilter.includes(item.categoryId);
          });
        if (!teamMatch || !categoryMatch) return false;

        const relevantItems = (p.itemIds || [])
          .map(id => (state.items || []).find(i => i.id === id))
          .filter(Boolean) as Item[];

        if (itemFilter.length > 0 && !(p.itemIds || []).some(id => itemFilter.includes(id))) return false;
        if (perfFilter.length > 0 && !relevantItems.some(i => perfFilter.includes(i.performanceType))) return false;
        if (itemTypeFilter.length > 0 && !relevantItems.some(i => itemTypeFilter.some(t => t.toLowerCase() === (i.type || '').toLowerCase()))) return false;
        return true;
      })
      .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
  }, [state, globalFilters]);

  const filteredItems = useMemo(() => {
    if (!state) return [];
    const itemTypeFilter = globalFilters?.itemType || [];
    const categoryFilter = globalFilters?.categoryId || [];
    const itemFilter = globalFilters?.itemId || [];
    const perfFilter = globalFilters?.performanceType || [];
    return (state.items || []).filter(i =>
      (categoryFilter.length === 0 || categoryFilter.includes(i.categoryId)) &&
      (perfFilter.length === 0 || perfFilter.includes(i.performanceType)) &&
      (itemTypeFilter.length === 0 || itemTypeFilter.some(t => t.toLowerCase() === (i.type || '').toLowerCase())) &&
      (itemFilter.length === 0 || itemFilter.includes(i.id))
    );
  }, [state, globalFilters]);

  const filteredSchedule = useMemo(() => {
    if (!state) return [];
    const itemTypeFilter = globalFilters?.itemType || [];
    const categoryFilter = globalFilters?.categoryId || [];
    const itemFilter = globalFilters?.itemId || [];
    const perfFilter = globalFilters?.performanceType || [];
    const stageFilter = globalFilters?.stage || [];
    const dateFilter = globalFilters?.date || [];

    const events = (state.schedule || []).filter(s => {
      const item = (state.items || []).find(i => i.id === s.itemId);
      const category = (state.categories || []).find(c => c.id === s.categoryId);
      if (!item) return false;
      if (dateFilter.length > 0 && !dateFilter.includes(s.date)) return false;
      if (stageFilter.length > 0 && !stageFilter.includes(s.stage)) return false;
      if (categoryFilter.length > 0 && !categoryFilter.includes(category?.id || '')) return false;
      if (perfFilter.length > 0 && !perfFilter.includes(item?.performanceType || '')) return false;
      if (itemTypeFilter.length > 0 && !itemTypeFilter.some(t => t.toLowerCase() === (item?.type || '').toLowerCase())) return false;
      if (itemFilter.length > 0 && !itemFilter.includes(item.id)) return false;
      return true;
    });

    const daysOrder = state.settings.eventDays || [];
    events.sort((a, b) => {
      const dA = daysOrder.indexOf(a.date);
      const dB = daysOrder.indexOf(b.date);
      if (dA !== dB) return (dA === -1 ? 999 : dA) - (dB === -1 ? 999 : dB);
      return parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time);
    });

    return events;
  }, [state, globalFilters]);

  const filteredResults = useMemo(() => {
    if (!state) return [];
    const itemTypeFilter = globalFilters?.itemType || [];
    const categoryFilter = globalFilters?.categoryId || [];
    const itemFilter = globalFilters?.itemId || [];
    const perfFilter = globalFilters?.performanceType || [];
    return (state.results || []).filter(r => {
      if (r.status !== ResultStatus.DECLARED) return false;
      const item = (state.items || []).find(i => i.id === r.itemId);
      const category = (state.categories || []).find(c => c.id === r.categoryId);
      if (!item || !category) return false;
      if (categoryFilter.length > 0 && !categoryFilter.includes(category?.id || '')) return false;
      if (perfFilter.length > 0 && !perfFilter.includes(item?.performanceType || '')) return false;
      if (itemTypeFilter.length > 0 && !itemTypeFilter.some(t => t.toLowerCase() === (item?.type || '').toLowerCase())) return false;
      if (itemFilter.length > 0 && !itemFilter.includes(item.id)) return false;
      return true;
    });
  }, [state, globalFilters]);

  const updatedResults = useMemo(() => {
    if (!state) return [];
    const itemTypeFilter = globalFilters?.itemType || [];
    const categoryFilter = globalFilters?.categoryId || [];
    const itemFilter = globalFilters?.itemId || [];
    const perfFilter = globalFilters?.performanceType || [];
    return (state.results || []).filter(r => {
      if (r.status !== ResultStatus.UPDATED) return false;
      const item = (state.items || []).find(i => i.id === r.itemId);
      const category = (state.categories || []).find(c => c.id === r.categoryId);
      if (!item || !category) return false;
      if (categoryFilter.length > 0 && !categoryFilter.includes(category?.id || '')) return false;
      if (perfFilter.length > 0 && !perfFilter.includes(item?.performanceType || '')) return false;
      if (itemTypeFilter.length > 0 && !itemTypeFilter.some(t => t.toLowerCase() === (item?.type || '').toLowerCase())) return false;
      if (itemFilter.length > 0 && !itemFilter.includes(item.id)) return false;
      return true;
    });
  }, [state, globalFilters]);

  const getStyles = () => `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Roboto+Slab:wght@400;500;600;700;800&display=swap');
      :root { --primary: #C21D2E; --secondary: #12A89D; --text-primary: #2C3628; --text-muted: #6D7568; --border: #E0E2D9; --table-header: #F7F3F0; --brand-green: #00A652; --accent-gold: #F9B344; }
      h1, h2, h3, h4, h5, h6 { font-family: 'Roboto Slab', serif; color: var(--primary) !important; }
      table, tr, td, p, li, div, span, a { color: var(--text-primary); font-family: 'Plus Jakarta Sans', sans-serif; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; font-size: 13px; border: 1px solid var(--border); table-layout: fixed; }
      th, td { border: 1px solid var(--border); padding: 8px 10px; text-align: left; word-wrap: break-word; } 
      thead { background-color: var(--table-header) !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } 
      th { font-weight: 700; color: var(--primary) !important; font-size: 11px; text-transform: uppercase; }
      tr:nth-child(even) { background-color: #FBFBFA !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page-break-before-always { page-break-before: always; }
      
      .enhanced-branding-header { position: relative; margin-bottom: 30px; text-align: center; }
      .institution-row { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 15px; text-align: left; }
      .inst-details { flex-grow: 1; }
      .inst-name { font-size: 16px; font-weight: 800; text-transform: uppercase; color: var(--brand-green); margin: 0; line-height: 1.2; }
      .inst-meta { font-size: 10px; color: #777; margin-top: 2px; }
      .inst-logo { max-height: 50px; margin-right: 15px; }
      
      .festival-row { padding: 10px 0; }
      .festival-logo-main { max-height: 100px; margin-bottom: 10px; }
      .festival-title-main { font-size: 28pt; font-weight: 900; text-transform: uppercase; margin: 0; color: var(--primary); letter-spacing: -1px; line-height: 1; }
      .festival-desc { font-size: 14px; color: var(--secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 2px; margin-top: 5px; }
      .festival-subtitle { font-size: 11px; color: #777; font-weight: 600; margin-top: 4px; }
      
      .decorative-divider { display: flex; align-items: center; justify-content: center; margin: 15px 0; }
      .decorative-divider::before, .decorative-divider::after { content: ""; height: 2px; flex-grow: 1; background: linear-gradient(to right, transparent, var(--accent-gold), transparent); }
      .decorative-dot { width: 8px; height: 8px; background: var(--accent-gold); border-radius: 50%; margin: 0 15px; }
      
      .report-title-badge { display: inline-block; padding: 5px 20px; background: var(--primary); color: white !important; border-radius: 4px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; margin-top: 10px; }

      .item-row { margin-bottom: 4px; display: flex; gap: 6px; align-items: flex-start; }
      .item-num { font-weight: 900; font-size: 0.85em; opacity: 0.6; padding-top: 1px; }
      .section-divider { border-top: 4px double #C21D2E; margin: 40px 0; padding-top: 20px; }
    </style>
  `;

  const getBrandingHeaderHTML = (reportTitle: string = '') => {
    const inst = state?.settings.institutionDetails;
    const branding = state?.settings.branding;
    const festivalName = branding?.eventName || 'Art Fest';
    const festivalTheme = state?.settings.heading || 'Festival Theme';
    const festivalDesc = branding?.description || '';

    return `
      <div class="enhanced-branding-header">
        ${inst?.name ? `
        <div class="institution-row">
          ${inst.logoUrl ? `<img src="${inst.logoUrl}" class="inst-logo" />` : ''}
          <div class="inst-details">
            <h4 class="inst-name">${inst.name}</h4>
            <div class="inst-meta">
                ${inst.address ? `<span>${inst.address}</span>` : ''}
                ${inst.contactNumber ? ` | <span>${inst.contactNumber}</span>` : ''}
                ${inst.email ? ` | <span>${inst.email}</span>` : ''}
            </div>
          </div>
        </div>
        ` : ''}

        <div class="festival-row">
          ${branding?.typographyUrl ? `<img src="${branding.typographyUrl}" class="festival-logo-main" />` : ''}
          <h1 class="festival-title-main">${festivalName}</h1>
          <p class="festival-desc">${festivalTheme}</p>
          ${festivalDesc ? `<p class="festival-subtitle">${festivalDesc}</p>` : ''}
        </div>

        <div class="decorative-divider">
          <div class="decorative-dot"></div>
        </div>

        ${reportTitle ? `<div class="report-title-badge">${reportTitle}</div>` : ''}
      </div>
    `;
  };

  const getWatermarkHTML = () => {
    if (!showWatermark) return '';
    const text = state?.settings.branding?.eventName || state?.settings.heading || 'Art Fest';
    const logoUrl = state?.settings.branding?.typographyUrlLight || state?.settings.branding?.typographyUrl;
    return `
    <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-family: 'Roboto Slab', serif; font-weight: 900; color: #C21D2E; opacity: 0.04; pointer-events: none; z-index: 9999; white-space: nowrap; user-select: none; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 30px;" class="watermark-layer">
        ${logoUrl ? `<img src="${logoUrl}" style="max-width: 700px; width: 60vw; height: auto; object-fit: contain; filter: grayscale(100%);" />` : ''}
        <div style="font-size: 7vw; line-height: 1; text-transform: uppercase; letter-spacing: 0.2em;">${text}</div>
    </div>
    `;
  };

  // --- Report Generators ---

  const generateParticipantProfiles = (paginated: boolean) => {
    if (!state) return;
    const itemTypeFilter = globalFilters.itemType || [];
    const profileStyles = ` <style> .profile-wrapper { page-break-inside: avoid; margin-bottom: 2rem; border: 2px solid #C21D2E; border-radius: 12px; padding: 1.5rem; background: #FFFFFF; position: relative; overflow: hidden; z-index: 1; } .profile-header { text-align: center; border-bottom: 1px solid #E0E2D9; padding-bottom: 1rem; margin-bottom: 1rem; } .profile-name { font-family: 'Roboto Slab', serif; font-size: 1.75rem; font-weight: 700; color: #C21D2E; margin: 0; text-transform: uppercase; } .profile-chest { font-family: 'Roboto Slab', serif; font-size: 1.5rem; font-weight: 800; color: #12A89D; margin-top: 5px; } .profile-details { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.9rem; margin-bottom: 1rem; } </style> `;
    let html = `${getStyles()}${profileStyles}${getWatermarkHTML()}${getBrandingHeaderHTML('Participant Profiles')}`;
    filteredParticipants.forEach((p, index) => {
      const team = getTeamName(p.teamId);
      const category = getCategoryName(p.categoryId);
      const participantScheduledItems = (p.itemIds || [])
        .map(itemId => {
          const item = (state.items || []).find(i => i.id === itemId);
          if (!item) return null;
          if (itemTypeFilter.length > 0 && !itemTypeFilter.some(t => t.toLowerCase() === (item.type || '').toLowerCase())) return null;
          const schedule = (state.schedule || []).find(s => s.itemId === itemId && s.categoryId === p.categoryId);
          return { item, schedule };
        })
        .filter(Boolean);

      const wrapperClass = paginated && index > 0 ? 'report-block profile-wrapper page-break-before-always' : 'report-block profile-wrapper';
      html += ` <div class="${wrapperClass}"> <div class="profile-header"> <div class="profile-name">${p.name}</div> <div class="profile-chest">Chest No: ${p.chestNumber}</div> </div> <div class="profile-details"> <div><strong>Team:</strong> ${team}</div> <div><strong>Category:</strong> ${category}</div> </div> ${participantScheduledItems.length > 0 ? ` <h4>Registered Items</h4> <table> <thead><tr><th>Item</th><th>Type</th><th>Date</th><th>Timing & Duration</th><th>Stage</th></tr></thead> <tbody> ${participantScheduledItems.map((si: any) => {
        const duration = (si.item?.duration && Number(si.item.duration) > 0) ? Number(si.item.duration) : 30;
        let timeDisplay = '-';
        if (si.schedule?.time) {
          const startMins = parseTimeToMinutes(si.schedule.time);
          const endMins = startMins + duration;
          timeDisplay = `${si.schedule.time} – ${formatMinutesToTime(endMins)} (${duration}m)`;
        }
        return ` <tr> <td><strong>${si.item?.name}</strong></td> <td>${si.item?.performanceType || si.item?.type || '-'}</td> <td>${si.schedule?.date || '-'}</td> <td>${timeDisplay}</td> <td>${si.schedule?.stage || '-'}</td> </tr> `;
      }).join('')} </tbody> </table> ` : '<p>No items registered.</p>'} </div> `;
    });
    setReportContent({ title: 'Participant Profiles', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateIDCards = () => {
    if (!state) return;
    const itemTypeFilter = globalFilters.itemType || [];
    const idCardStyles = `
      <style>
        .id-grid { display: flex; flex-wrap: wrap; gap: 25px; justify-content: center; z-index: 1; position: relative; padding: 20px; }
        .id-card { 
            width: 320px; 
            border: 2px solid #C21D2E; 
            border-radius: 16px; 
            background: #fff; 
            box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); 
            overflow: hidden; 
            page-break-inside: avoid; 
            margin-bottom: 15px; 
            position: relative;
        }
        .id-top-bar { height: 8px; background: #C21D2E; }
        .id-header { padding: 18px; border-bottom: 1px solid #f1f5f9; text-align: center; background: #fafafa; }
        .id-chest { 
            font-family: 'Roboto Slab', serif; 
            font-size: 1.8rem; 
            font-weight: 900; 
            color: #C21D2E; 
            letter-spacing: -1px;
            line-height: 1;
            margin-bottom: 6px;
        }
        .id-name { 
            font-family: 'Plus Jakarta Sans', sans-serif;
            font-size: 1rem; 
            font-weight: 800; 
            text-transform: uppercase; 
            color: #C21D2E;
            line-height: 1.2;
        }
        .id-meta { font-size: 0.75rem; color: #666; font-weight: 600; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
        
        .id-body { padding: 15px 18px; }
        .zone-group { margin-bottom: 12px; }
        .zone-title { 
            font-size: 9px; 
            font-weight: 900; 
            text-transform: uppercase; 
            letter-spacing: 1.5px; 
            color: #12A89D; 
            border-bottom: 1px solid #E0E2D9;
            padding-bottom: 4px;
            margin-bottom: 8px;
            display: flex;
            align-items: center;
            gap: 5px;
        }
        .type-subgroup { margin-bottom: 8px; padding-left: 4px; }
        .type-label { font-size: 8px; font-weight: 800; color: #999; margin-bottom: 4px; text-transform: uppercase; }
        
        .item-list { display: flex; flex-wrap: wrap; gap: 4px; }
        .item-chip { 
            font-size: 10px; 
            font-weight: 700;
            background: #f8fafc; 
            border: 1px solid #e2e8f0; 
            padding: 3px 8px; 
            border-radius: 6px; 
            color: #475569;
        }
        .id-footer { 
            padding: 10px; 
            background: #C21D2E; 
            color: white !important; 
            text-align: center; 
            font-size: 9px; 
            font-weight: 800; 
            text-transform: uppercase; 
            letter-spacing: 2px;
        }
      </style>
    `;

    let html = `${getStyles()}${idCardStyles}${getWatermarkHTML()}
      <div style="text-align:center; padding: 20px;">${getBrandingHeaderHTML('Official Identity Cards')}</div>
      <div class="id-grid">
    `;

    filteredParticipants.forEach(p => {
      const team = getTeamName(p.teamId);
      const categoryName = getCategoryName(p.categoryId);
      const items = (p.itemIds || []).map(id => (state.items || []).find(i => i.id === id)).filter(Boolean) as Item[];
      const relevantItems = items.filter(i => itemTypeFilter.length === 0 || itemTypeFilter.some(t => t.toLowerCase() === (i.type || '').toLowerCase()));

      const groupedItems: Record<string, Record<string, Item[]>> = {};
      relevantItems.forEach(item => {
        const zone = item.performanceType;
        const type = item.type;
        if (!groupedItems[zone]) groupedItems[zone] = {};
        if (!groupedItems[zone][type]) groupedItems[zone][type] = [];
        groupedItems[zone][type].push(item);
      });

      html += `
            <div class="id-card">
                <div class="id-top-bar"></div>
                <div class="id-header">
                    <div class="id-chest">${p.chestNumber}</div>
                    <div class="id-name">${p.name}</div>
                    <div class="id-meta">${team} <span style="opacity:0.3; margin: 0 4px;">|</span> ${categoryName}</div>
                </div>
                <div class="id-body">
                    ${Object.entries(groupedItems).sort(([z1], [z2]) => z1.localeCompare(z2)).map(([zone, types]) => `
                        <div class="zone-group">
                            <div class="zone-title">
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                                ${zone} Zone
                            </div>
                            ${Object.entries(types).sort(([t1], [t2]) => t1.localeCompare(t2)).map(([type, list]) => `
                                <div class="type-subgroup">
                                    <div class="type-label">${type}s</div>
                                    <div class="item-list">
                                        ${list.map(i => `<div class="item-chip">${i.name}</div>`).join('')}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `).join('')}
                    ${relevantItems.length === 0 ? '<div style="text-align:center; padding: 20px; color:#ccc; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px;">No Items Registered</div>' : ''}
                </div>
                <div class="id-footer">${state?.settings.branding?.eventName || 'Art Fest 2026'}</div>
            </div>
        `;
    });

    html += `</div>`;
    setReportContent({ title: 'Participant ID Cards', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateItemsChecklist = () => {
    if (!state) return;
    const items = [...filteredItems].sort((a, b) => a.name.localeCompare(b.name));
    let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Reporting Checklist')}`;
    items.forEach((item, index) => {
      const category = (state.categories || []).find(c => c.id === item.categoryId)?.name;
      const participants = (state.participants || [])
        .filter(p => (p.itemIds || []).includes(item.id))
        .filter(p => (globalFilters?.teamId || []).length === 0 || (globalFilters?.teamId || []).includes(p.teamId));
      if (participants.length === 0) return;
      let displayEntries = [];
      if (item.type === ItemType.GROUP) {
        const groups: { [key: string]: Participant[] } = {};
        participants.forEach(p => {
          const key = `${p.teamId}_${p.itemGroups?.[item.id] || 1}`;
          if (!groups[key]) groups[key] = [];
          groups[key].push(p);
        });
        displayEntries = Object.values(groups)
          .map(members => {
            const leader = members.find(p => p.groupLeaderItemIds?.includes(item.id)) || members[0];
            return { id: leader.id, chestNumber: leader.groupChestNumbers?.[item.id] || leader.chestNumber, name: `${leader.name} & Party`, teamId: leader.teamId };
          })
          .sort((a, b) => a.chestNumber.localeCompare(b.chestNumber, undefined, { numeric: true }));
      } else {
        displayEntries = participants
          .map(p => ({ id: p.id, chestNumber: p.chestNumber, name: p.name, teamId: p.teamId }))
          .sort((a, b) => a.chestNumber.localeCompare(b.chestNumber, undefined, { numeric: true }));
      }
      html += ` <div class="report-block" style="margin-bottom: 2rem; ${index > 0 && isPaginated ? 'page-break-before: always;' : ''}"> <div class="block-header" style="background: var(--table-header); padding: 10px; border: 1px solid #E0E2D9;"> <h3 style="margin:0;">${item.name} (${item.type})</h3> <p style="margin:0;">Category: ${category} | Duration: ${item.duration} min</p> </div> <table> <thead><tr><th>Sl</th><th>Code</th><th>Chest No</th><th>Name</th><th>Team</th><th>Signature</th></tr></thead> <tbody> ${displayEntries.map((p, i) => {
        const tab = (state.tabulation || []).find(t => t.itemId === item.id && t.participantId === p.id);
        const code = tab?.codeLetter || '-';
        return ` <tr><td>${i + 1}</td><td style="font-weight:bold;color:#6366f1">${code}</td><td style="font-weight:bold">${p.chestNumber}</td><td>${p.name}</td><td>${getTeamName(p.teamId)}</td><td></td></tr> `;
      }).join('')} </tbody> </table> </div> `;
    });
    setReportContent({ title: 'Reporting List', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateResultsReport = (targetMilestone?: number | 'matrix' | 'total') => {
    if (!state) return;
    const MILESTONES = [10, 20, 35, 50, 60, 80, 90];
    const resultsList = filteredResults;

    const codeLetterMap = new Map<string, string>();
    (state.tabulation || []).forEach(tab => {
      if (tab.codeLetter) {
        codeLetterMap.set(`${tab.itemId}-${tab.participantId}`, tab.codeLetter);
      }
    });

    if (resultsList.length === 0) {
      const emptyHtml = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Declared Results')}
              <div style="text-align: center; padding: 60px 20px; color: #6b7280;">
                  <p style="font-size: 16px; font-weight: 600;">No declared results match current filters.</p>
                  <p style="font-size: 12px; margin-top: 6px;">Ensure competition results are declared in the Judgement section.</p>
              </div>`;
      setReportContent({ title: 'Declared Results', content: emptyHtml, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    if (typeof targetMilestone === 'number' && resultsList.length < targetMilestone) {
      alert(`Milestone ${targetMilestone} has not been reached yet (${resultsList.length}/${targetMilestone} items currently declared). Showing all ${resultsList.length} declared items.`);
      targetMilestone = undefined;
    }

    const calcWinnerPoints = (item: Item, winner: any) => {
      const gradeConfig = item.type === ItemType.GROUP ? (state.gradePoints?.group || []) : (state.gradePoints?.single || []);
      let gradeName = '-';
      let gradePts = 0;
      if (winner.gradeId) {
        const g = gradeConfig.find(gr => gr.id === winner.gradeId);
        if (g) {
          gradeName = g.name;
          gradePts = item.gradePointsOverride && item.gradePointsOverride[g.id] !== undefined ? item.gradePointsOverride[g.id] : (g.points || 0);
        }
      }
      let standingPts = 0;
      let standingLabel = '-';
      if (winner.position === 1) {
        standingPts = item.points?.first || 0;
        standingLabel = '1st Place';
      } else if (winner.position === 2) {
        standingPts = item.points?.second || 0;
        standingLabel = '2nd Place';
      } else if (winner.position === 3) {
        standingPts = item.points?.third || 0;
        standingLabel = '3rd Place';
      } else if (winner.position && winner.position > 0) {
        standingLabel = `${winner.position}th Place`;
      }
      return { standingPts, standingLabel, gradeName, gradePts, totalPoints: standingPts + gradePts };
    };

    const cumulativeTeams: Record<string, {
      teamId: string;
      teamName: string;
      gradePoints: number;
      standingPoints: number;
      totalPoints: number;
      firstCount: number;
      secondCount: number;
      thirdCount: number;
    }> = {};

    (state.teams || []).forEach(t => {
      cumulativeTeams[t.id] = {
        teamId: t.id,
        teamName: t.name,
        gradePoints: 0,
        standingPoints: 0,
        totalPoints: 0,
        firstCount: 0,
        secondCount: 0,
        thirdCount: 0
      };
    });

    const milestoneSnapshots = new Map<number, typeof cumulativeTeams>();

    resultsList.forEach((res, idx) => {
      const count = idx + 1;
      const item = (state.items || []).find(i => i.id === res.itemId);
      if (item) {
        (res.winners || []).forEach(w => {
          const p = (state.participants || []).find(part => part.id === w.participantId);
          if (p && cumulativeTeams[p.teamId]) {
            const pts = calcWinnerPoints(item, w);
            cumulativeTeams[p.teamId].gradePoints += pts.gradePts;
            cumulativeTeams[p.teamId].standingPoints += pts.standingPts;
            cumulativeTeams[p.teamId].totalPoints += pts.totalPoints;
            if (w.position === 1) cumulativeTeams[p.teamId].firstCount++;
            else if (w.position === 2) cumulativeTeams[p.teamId].secondCount++;
            else if (w.position === 3) cumulativeTeams[p.teamId].thirdCount++;
          }
        });
      }

      if (MILESTONES.includes(count) || count === resultsList.length) {
        const snap: typeof cumulativeTeams = {};
        Object.entries(cumulativeTeams).forEach(([tid, data]) => {
          snap[tid] = { ...data };
        });
        milestoneSnapshots.set(count, snap);
      }
    });

    const renderMilestoneStandingTable = (count: number, isFinalTotal: boolean = false) => {
      const snap = milestoneSnapshots.get(count);
      if (!snap) return '';
      const sortedTeams = Object.values(snap)
        .filter(t => (globalFilters?.teamId || []).length === 0 || (globalFilters?.teamId || []).includes(t.teamId))
        .sort((a, b) => b.totalPoints - a.totalPoints || b.standingPoints - a.standingPoints || b.firstCount - a.firstCount);

      const title = isFinalTotal
        ? `Team Standings & Total Points — Total Items Declaration (${count} Items)`
        : `Team Standings & Total Points — After ${count} Items Declaration`;
      const subtitle = isFinalTotal
        ? `Final cumulative team standings across all ${count} declared items`
        : `Cumulative points standing progression up to Item #${count}`;
      const badge = isFinalTotal ? `Total Declaration: ${count} Items` : `Milestone: ${count} Items`;

      return `
              <div class="milestone-block ${isPaginated ? 'page-break-before-always' : ''}" style="margin: 2.5rem 0 2rem 0; border: 2px solid #C21D2E; border-radius: 8px; overflow: hidden; page-break-inside: avoid; box-shadow: 0 4px 10px rgba(194, 29, 46, 0.08);">
                  <div style="background: linear-gradient(135deg, #C21D2E, #991b1b); color: white; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center;">
                      <div>
                          <h3 style="margin: 0; color: white !important; font-size: 15px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
                              🏆 ${title}
                          </h3>
                          <div style="font-size: 11px; color: #fecaca; margin-top: 2px; font-weight: 600;">
                              ${subtitle}
                          </div>
                      </div>
                      <div style="background: rgba(255,255,255,0.22); color: white; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; border: 1px solid rgba(255,255,255,0.35); white-space: nowrap;">
                          ${badge}
                      </div>
                  </div>
                  <table style="width: 100%; margin: 0; border: none; font-size: 12px; border-collapse: collapse;">
                      <thead>
                          <tr style="background: #FDF2F2 !important;">
                              <th style="width: 8%; text-align: center; color: #991b1b !important;">Rank</th>
                              <th style="width: 32%; color: #991b1b !important;">Team Name</th>
                              <th style="width: 15%; text-align: center; color: #991b1b !important;">1st / 2nd / 3rd</th>
                              <th style="width: 15%; text-align: center; color: #991b1b !important;">Grade Points</th>
                              <th style="width: 15%; text-align: center; color: #991b1b !important;">Standing Points</th>
                              <th style="width: 15%; text-align: center; color: #991b1b !important;">Total Points</th>
                          </tr>
                      </thead>
                      <tbody>
                          ${sortedTeams.map((t, idx) => `
                              <tr style="${idx === 0 ? 'background-color: #fefce8 !important; font-weight: 700;' : ''}">
                                  <td style="text-align: center; font-weight: 800; font-size: 13px;">
                                      ${idx === 0 ? '🥇 1' : idx === 1 ? '🥈 2' : idx === 2 ? '🥉 3' : idx + 1}
                                  </td>
                                  <td style="font-weight: 700; color: #1f2937;">${t.teamName}</td>
                                  <td style="text-align: center; font-size: 11px; color: #4b5563;">
                                      <span style="color: #b45309; font-weight: 700;">${t.firstCount}</span> / 
                                      <span style="color: #4b5563; font-weight: 700;">${t.secondCount}</span> / 
                                      <span style="color: #b45309; font-weight: 700;">${t.thirdCount}</span>
                                  </td>
                                  <td style="text-align: center; font-weight: 600; color: #047857;">${t.gradePoints} pts</td>
                                  <td style="text-align: center; font-weight: 700; color: #b91c1c;">${t.standingPoints} pts</td>
                                  <td style="text-align: center; font-weight: 900; color: #0f766e; font-size: 13px;">${t.totalPoints} pts</td>
                              </tr>
                          `).join('')}
                      </tbody>
                  </table>
              </div>
          `;
    };

    const renderMilestonesOverviewMatrix = () => {
      const latestSnap = milestoneSnapshots.get(resultsList.length) || cumulativeTeams;
      const sortedTeams = Object.values(latestSnap)
        .filter(t => (globalFilters?.teamId || []).length === 0 || (globalFilters?.teamId || []).includes(t.teamId))
        .sort((a, b) => b.totalPoints - a.totalPoints || b.standingPoints - a.standingPoints || b.firstCount - a.firstCount);

      return `
              <div class="report-block" style="margin-bottom: 2.5rem; border: 1px solid #E0E2D9; border-radius: 8px; overflow: hidden; page-break-inside: avoid;">
                  <div style="background: var(--table-header); padding: 12px 16px; border-bottom: 1px solid #E0E2D9; border-left: 5px solid #C21D2E; display: flex; justify-content: space-between; align-items: center;">
                      <div>
                          <h3 style="margin: 0; color: #C21D2E; font-size: 15px; font-weight: 800; text-transform: uppercase;">
                              📊 Declared Points Progression Milestones
                          </h3>
                          <div style="font-size: 11px; color: #555; margin-top: 2px;">
                              Team points progression after 10, 20, 35, 50, 60, 80, 90, and total items declaration
                          </div>
                      </div>
                      <span style="font-size: 11px; font-weight: 700; color: #047857; background: #ecfdf5; padding: 4px 10px; border-radius: 9999px; border: 1px solid #a7f3d0;">
                          ${resultsList.length} Items Declared
                      </span>
                  </div>
                  <table style="width: 100%; margin: 0; font-size: 12px; border-collapse: collapse;">
                      <thead>
                          <tr>
                              <th style="width: 6%; text-align: center;">Rank</th>
                              <th style="width: 22%;">Team Name</th>
                              ${MILESTONES.map(m => `
                                  <th style="text-align: center; font-size: 11px; ${resultsList.length >= m ? 'color: #C21D2E !important;' : 'opacity: 0.5;'}">
                                      After ${m}
                                  </th>
                              `).join('')}
                              <th style="text-align: center; background: #FEF2F2 !important; color: #991b1b !important; font-weight: 800;">
                                  Total (${resultsList.length})
                              </th>
                          </tr>
                      </thead>
                      <tbody>
                          ${sortedTeams.map((t, idx) => `
                                  <tr style="${idx === 0 ? 'background-color: #fefce8 !important; font-weight: 700;' : ''}">
                                      <td style="text-align: center; font-weight: 800;">${idx === 0 ? '🏆 1' : idx + 1}</td>
                                      <td style="font-weight: 700; color: #1f2937;">${t.teamName}</td>
                                      ${MILESTONES.map(m => {
                                        const snap = milestoneSnapshots.get(m);
                                        if (!snap) return '<td style="text-align: center; color: #9ca3af; font-size: 11px;">—</td>';
                                        const pts = snap[t.teamId]?.totalPoints ?? 0;
                                        return `<td style="text-align: center; font-weight: 700; color: #1e293b;">${pts}</td>`;
                                      }).join('')}
                                      <td style="text-align: center; font-weight: 900; color: #0f766e; font-size: 13px; background: #F0FDF4 !important;">
                                          ${t.totalPoints} pts
                                      </td>
                                  </tr>
                              `).join('')}
                      </tbody>
                  </table>
              </div>
          `;
    };

    const renderDeclaredItemBlock = (result: any, idx: number) => {
      const decNum = idx + 1;
      const item = (state.items || []).find(i => i.id === result.itemId);
      const category = (state.categories || []).find(c => c.id === result.categoryId);
      if (!item || !category) return '';

      const sortedWinners = [...(result.winners || [])].sort((a, b) => (a.position || 9) - (b.position || 9));
      return `
              <div class="report-block ${idx > 0 && isPaginated ? 'page-break-before-always' : ''}" style="margin-bottom: 2rem; page-break-inside: avoid;">
                  <div class="block-header" style="background: var(--table-header); padding: 10px 14px; border: 1px solid #E0E2D9; border-left: 5px solid var(--primary); display: flex; justify-content: space-between; align-items: center;">
                      <div>
                          <div style="font-size: 10px; font-weight: 800; color: #6b7280; text-transform: uppercase;">
                              Declared Item #${decNum} of ${resultsList.length}
                          </div>
                          <h4 style="margin: 2px 0 0 0; color: var(--primary); font-size: 15px; font-weight: 800; text-transform: uppercase;">
                              ${item.name} (${category.name})
                          </h4>
                          <div style="font-size: 11px; color: #555; margin-top: 2px; font-weight: 600;">
                              Type: <strong>${item.type}</strong> &nbsp;|&nbsp; Performance: <strong>${item.performanceType}</strong>
                          </div>
                      </div>
                      <div style="text-align: right;">
                          <span style="display: inline-block; background: #C21D2E; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
                              ${result.status || 'Declared'}
                          </span>
                      </div>
                  </div>
                  <table style="width: 100%; margin-top: 0; border-top: none;">
                      <thead>
                          <tr>
                              <th style="width: 7%; text-align: center;">Rank</th>
                              <th style="width: 11%; text-align: center;">Code Letter</th>
                              <th style="width: 12%; text-align: center;">Chest No</th>
                              <th style="width: 28%;">Name of Participant</th>
                              <th style="width: 20%;">Team</th>
                              <th style="width: 11%; text-align: center;">Grade</th>
                              <th style="width: 11%; text-align: center;">Points</th>
                          </tr>
                      </thead>
                      <tbody>
                          ${sortedWinners.length === 0 ? `
                              <tr><td colspan="7" style="text-align: center; color: #888; padding: 12px;">No winners recorded for this event.</td></tr>
                          ` : sortedWinners.map(w => {
                            const p = (state.participants || []).find(part => part.id === w.participantId);
                            const pts = calcWinnerPoints(item, w);
                            const isGroup = item.type === ItemType.GROUP;
                            const displayName = isGroup ? `${p?.name || 'Unknown'} & Party` : (p?.name || 'Unknown');
                            const chest = isGroup && p?.groupChestNumbers?.[item.id] ? p.groupChestNumbers[item.id] : (p?.chestNumber || '-');

                            let codeLetter = codeLetterMap.get(`${item.id}-${w.participantId}`) ||
                              (state.tabulation || []).find(t => t.itemId === item.id && t.participantId === w.participantId)?.codeLetter || '';
                            if (!codeLetter && isGroup && p) {
                              const gIdx = p.itemGroups?.[item.id] || 1;
                              const groupMembers = (state.participants || []).filter(m =>
                                m.teamId === p.teamId && (m.itemGroups?.[item.id] || 1) === gIdx && (m.itemIds || []).includes(item.id)
                              );
                              for (const m of groupMembers) {
                                const found = codeLetterMap.get(`${item.id}-${m.id}`) ||
                                  (state.tabulation || []).find(t => t.itemId === item.id && t.participantId === m.id)?.codeLetter;
                                if (found) { codeLetter = found; break; }
                              }
                            }

                            return `
                                  <tr>
                                      <td style="text-align: center; font-weight: 800; font-size: 13px;">
                                          ${w.position === 1 ? '🥇 1st' : w.position === 2 ? '🥈 2nd' : w.position === 3 ? '🥉 3rd' : w.position ? `${w.position}th` : '-'}
                                      </td>
                                      <td style="text-align: center; font-weight: 800; color: #4338ca; font-size: 13px; font-family: monospace;">
                                          ${codeLetter || '-'}
                                      </td>
                                      <td style="text-align: center; font-weight: 700; color: #4b5563;">${chest}</td>
                                      <td>
                                          <div style="font-weight: 700; color: #1f2937;">${displayName}</div>
                                      </td>
                                      <td style="font-weight: 600; color: #374151;">${getTeamName(p?.teamId || '')}</td>
                                      <td style="text-align: center;">
                                          ${pts.gradeName !== '-' ? `
                                              <span style="display: inline-block; padding: 2px 8px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 4px; font-weight: 800; font-size: 11px;">
                                                  ${pts.gradeName}
                                              </span>
                                          ` : '<span style="color: #9ca3af;">-</span>'}
                                      </td>
                                      <td style="text-align: center; font-weight: 800; color: #0f766e;">
                                          ${pts.totalPoints > 0 ? `${pts.totalPoints} pts` : '0 pts'}
                                      </td>
                                  </tr>
                              `;
                          }).join('')}
                      </tbody>
                  </table>
              </div>
          `;
    };

    if (targetMilestone === 'matrix') {
      let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Declared Points - Milestones Progression Matrix')}`;
      html += renderMilestonesOverviewMatrix();
      MILESTONES.forEach(m => {
        if (resultsList.length >= m) html += renderMilestoneStandingTable(m, false);
      });
      html += renderMilestoneStandingTable(resultsList.length, true);
      setReportContent({ title: 'Declared Points - Milestones Matrix', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    if (typeof targetMilestone === 'number') {
      let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML(`Declared Results — After ${targetMilestone} Items Declaration`)}`;
      html += renderMilestoneStandingTable(targetMilestone, false);
      resultsList.slice(0, targetMilestone).forEach((res, idx) => {
        html += renderDeclaredItemBlock(res, idx);
      });
      setReportContent({ title: `Declared Results - After ${targetMilestone} Items`, content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    if (targetMilestone === 'total') {
      let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML(`Declared Results — Total Items Declaration (${resultsList.length} Items)`)}`;
      html += renderMilestoneStandingTable(resultsList.length, true);
      html += renderMilestonesOverviewMatrix();
      resultsList.forEach((res, idx) => {
        html += renderDeclaredItemBlock(res, idx);
      });
      setReportContent({ title: 'Declared Results - Total Items Declaration', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Declared Results Report')}`;
    html += renderMilestonesOverviewMatrix();
    resultsList.forEach((res, idx) => {
      const decNum = idx + 1;
      html += renderDeclaredItemBlock(res, idx);
      if (MILESTONES.includes(decNum)) {
        html += renderMilestoneStandingTable(decNum, decNum === resultsList.length);
      }
    });
    if (resultsList.length > 0 && !MILESTONES.includes(resultsList.length)) {
      html += renderMilestoneStandingTable(resultsList.length, true);
    }

    setReportContent({ title: 'Declared Results', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateUpdatedPointsReport = (teamFilterId?: string) => {
    if (!state) return;
    const codeLetterMap = new Map<string, string>();
    (state.tabulation || []).forEach(tab => {
      if (tab.codeLetter) {
        codeLetterMap.set(`${tab.itemId}-${tab.participantId}`, tab.codeLetter);
      }
    });

    const activeTeamFilter = teamFilterId ? [teamFilterId] : (globalFilters?.teamId || []);
    const targetTeamName = teamFilterId ? getTeamName(teamFilterId) : '';
    const itemsToProcess = updatedResults;

    let renderedCount = 0;
    let totalAllPoints = 0;
    let totalStandingPoints = 0;
    let totalGradePoints = 0;
    let blocksHtml = '';

    itemsToProcess.forEach(res => {
      const item = (state.items || []).find(i => i.id === res.itemId);
      const category = (state.categories || []).find(c => c.id === res.categoryId);
      if (!item || !category) return;

      const entryMap = new Map<string, {
        participantId: string;
        position: number | null;
        mark: number | null;
        gradeId: string | null;
        codeLetter: string;
      }>();

      (state.tabulation || [])
        .filter(t => t.itemId === item.id)
        .forEach(t => {
          entryMap.set(t.participantId, {
            participantId: t.participantId,
            position: t.position ?? null,
            mark: t.finalMark ?? null,
            gradeId: t.gradeId ?? null,
            codeLetter: t.codeLetter || ''
          });
        });

      (res.winners || []).forEach(w => {
        const existing = entryMap.get(w.participantId);
        entryMap.set(w.participantId, {
          participantId: w.participantId,
          position: w.position ?? existing?.position ?? null,
          mark: w.mark ?? existing?.mark ?? null,
          gradeId: w.gradeId ?? existing?.gradeId ?? null,
          codeLetter: existing?.codeLetter || codeLetterMap.get(`${item.id}-${w.participantId}`) || ''
        });
      });

      const rows: {
        codeLetter: string;
        participantName: string;
        chestNumber: string;
        teamName: string;
        teamId: string;
        gradeName: string;
        gradePts: number;
        position: number | null;
        standingPts: number;
        standingLabel: string;
        totalPoints: number;
        finalMark: number | null;
      }[] = [];

      entryMap.forEach(entry => {
        const p = (state.participants || []).find(part => part.id === entry.participantId);
        if (!p || (activeTeamFilter.length > 0 && !activeTeamFilter.includes(p.teamId))) return;

        const codeLetter = entry.codeLetter || codeLetterMap.get(`${item.id}-${p.id}`) || '-';
        const isGroup = item.type === ItemType.GROUP;
        const gradeConfig = isGroup ? (state.gradePoints?.group || []) : (state.gradePoints?.single || []);

        let gradeName = '-';
        let gradePts = 0;
        if (entry.gradeId) {
          const g = gradeConfig.find(gr => gr.id === entry.gradeId);
          if (g) {
            gradeName = g.name;
            gradePts = item.gradePointsOverride && item.gradePointsOverride[g.id] !== undefined ? item.gradePointsOverride[g.id] : (g.points || 0);
          }
        }

        const pos = entry.position;
        if (!pos || pos < 1 || pos > 3) return;

        let standingPts = 0;
        let standingLabel = '-';
        if (pos === 1) { standingPts = item.points?.first || 0; standingLabel = '1st Place'; }
        else if (pos === 2) { standingPts = item.points?.second || 0; standingLabel = '2nd Place'; }
        else if (pos === 3) { standingPts = item.points?.third || 0; standingLabel = '3rd Place'; }

        const totalPoints = standingPts + gradePts;
        totalAllPoints += totalPoints;
        totalStandingPoints += standingPts;
        totalGradePoints += gradePts;

        rows.push({
          codeLetter,
          participantName: isGroup ? `${p.name} & Party` : p.name,
          chestNumber: p.chestNumber || '',
          teamName: getTeamName(p.teamId),
          teamId: p.teamId,
          gradeName,
          gradePts,
          position: pos,
          standingPts,
          standingLabel,
          totalPoints,
          finalMark: entry.mark
        });
      });

      if (rows.length === 0) return;

      rows.sort((a, b) => {
        const pA = a.position && a.position > 0 ? a.position : 999;
        const pB = b.position && b.position > 0 ? b.position : 999;
        if (pA !== pB) return pA - pB;
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        if (b.gradePts !== a.gradePts) return b.gradePts - a.gradePts;
        return (a.codeLetter || '').localeCompare(b.codeLetter || '', undefined, { numeric: true });
      });

      const pageBreakClass = renderedCount > 0 && isPaginated ? 'page-break-before-always' : '';
      renderedCount++;

      blocksHtml += `
              <div class="report-block ${pageBreakClass}" style="margin-bottom: 2.2rem; page-break-inside: avoid;">
                  <div class="block-header" style="background: var(--table-header); padding: 12px 16px; border: 1px solid #E0E2D9; border-left: 5px solid var(--primary); display: flex; justify-content: space-between; align-items: center;">
                      <div>
                          <h3 style="margin: 0; color: var(--primary); font-size: 15px; font-weight: 800; text-transform: uppercase;">${item.name}</h3>
                          <div style="font-size: 11px; color: #555; margin-top: 3px; font-weight: 600;">
                              Category: <strong>${category.name}</strong> &nbsp;|&nbsp; Type: <strong>${item.type}</strong> &nbsp;|&nbsp; Performance: <strong>${item.performanceType}</strong>
                          </div>
                      </div>
                      <div style="text-align: right;">
                          <span style="display: inline-block; background: #12A89D; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
                              ${res.status || 'Updated'}
                          </span>
                      </div>
                  </div>
                  <table style="width: 100%; margin-top: 0; border-top: none;">
                      <thead>
                          <tr>
                              <th style="width: 5%; text-align: center;">Sl</th>
                              <th style="width: 13%; text-align: center;">Code Letter</th>
                              <th style="width: 31%;">Name of the Participants</th>
                              <th style="width: 19%;">Team Name</th>
                              <th style="width: 11%; text-align: center;">Grade</th>
                              <th style="width: 12%; text-align: center;">Point based on Standings</th>
                              <th style="width: 9%; text-align: center;">Total Points</th>
                          </tr>
                      </thead>
                      <tbody>
                          ${rows.map((r, idx) => `
                              <tr>
                                  <td style="text-align: center; color: #888; font-weight: 600;">${idx + 1}</td>
                                  <td style="text-align: center; font-weight: 800; color: #4338ca; font-size: 14px; font-family: monospace;">
                                      ${r.codeLetter || '-'}
                                  </td>
                                  <td>
                                      <div style="font-weight: 700; color: #1f2937; font-size: 13px;">${r.participantName}</div>
                                      ${r.chestNumber ? `<div style="font-size: 10px; color: #6b7280;">Chest No: <strong>${r.chestNumber}</strong></div>` : ''}
                                  </td>
                                  <td style="font-weight: 600; color: #374151;">${r.teamName}</td>
                                  <td style="text-align: center;">
                                      ${r.gradeName !== '-' ? `
                                          <span style="display: inline-block; padding: 2px 8px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 4px; font-weight: 800; font-size: 12px;">
                                              ${r.gradeName}
                                          </span>
                                          ${r.gradePts > 0 ? `<div style="font-size: 10px; color: #059669; font-weight: 700; margin-top: 2px;">+${r.gradePts} pts</div>` : ''}
                                      ` : '<span style="color: #9ca3af; font-size: 12px;">-</span>'}
                                  </td>
                                  <td style="text-align: center;">
                                      ${r.standingPts > 0 ? `
                                          <span style="display: inline-block; padding: 2px 8px; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 4px; font-weight: 800; font-size: 12px;">
                                              ${r.standingPts} pts
                                          </span>
                                          <div style="font-size: 10px; color: #991b1b; font-weight: 700; margin-top: 2px;">(${r.standingLabel})</div>
                                      ` : r.position && r.position > 0 ? `
                                          <span style="font-size: 11px; color: #6b7280; font-weight: 600;">${r.standingLabel} (0 pts)</span>
                                      ` : '<span style="color: #9ca3af; font-size: 12px;">0 pts</span>'}
                                  </td>
                                  <td style="text-align: center; font-weight: 800; color: #0f766e; font-size: 13px;">
                                      ${r.totalPoints > 0 ? `${r.totalPoints} pts` : '0 pts'}
                                  </td>
                              </tr>
                          `).join('')}
                      </tbody>
                  </table>
              </div>
          `;
    });

    const title = targetTeamName ? `Updated Points - ${targetTeamName}` : 'Updated Points Report';
    let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML(title)}`;
    html += `
          <div style="display: flex; gap: 15px; margin-bottom: 25px; flex-wrap: wrap;">
              <div style="flex: 1; min-width: 140px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; text-align: center;">
                  <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase;">Updated Items</div>
                  <div style="font-size: 22px; font-weight: 900; color: #1e293b; margin-top: 4px;">${renderedCount}</div>
              </div>
              <div style="flex: 1; min-width: 140px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 16px; text-align: center;">
                  <div style="font-size: 11px; font-weight: 700; color: #166534; text-transform: uppercase;">Total Grade Points</div>
                  <div style="font-size: 22px; font-weight: 900; color: #15803d; margin-top: 4px;">${totalGradePoints}</div>
              </div>
              <div style="flex: 1; min-width: 140px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px 16px; text-align: center;">
                  <div style="font-size: 11px; font-weight: 700; color: #991b1b; text-transform: uppercase;">Points from Standings</div>
                  <div style="font-size: 22px; font-weight: 900; color: #b91c1c; margin-top: 4px;">${totalStandingPoints}</div>
              </div>
              <div style="flex: 1; min-width: 140px; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 12px 16px; text-align: center;">
                  <div style="font-size: 11px; font-weight: 700; color: #115e59; text-transform: uppercase;">Total Updated Points</div>
                  <div style="font-size: 22px; font-weight: 900; color: #0f766e; margin-top: 4px;">${totalAllPoints}</div>
              </div>
          </div>
      `;

    if (renderedCount === 0) {
      html += `
              <div style="text-align: center; padding: 60px 20px; color: #6b7280;">
                  <p style="font-size: 16px; font-weight: 600;">No updated points available matching the current filters.</p>
                  <p style="font-size: 12px; margin-top: 6px;">Ensure competition results are declared or updated in the Judgement or Tabulation sections.</p>
              </div>
          `;
    } else {
      html += blocksHtml;
    }

    setReportContent({ title, content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateValuationSheet = () => {
    if (!state) return;
    let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Valuation Sheets')}`;
    let sheetCount = 0;
    const validJudgeIds = new Set((state.judges || []).map(j => j.id));

    [...filteredItems].sort((a, b) => a.name.localeCompare(b.name)).forEach(item => {
      const enrolledParticipants = (state.participants || []).filter(p => (p.itemIds || []).includes(item.id));
      if (enrolledParticipants.length === 0) return;

      let entries: { id: string; chestNumber: string; codeLetter: string }[] = [];
      if (item.type === ItemType.GROUP) {
        const groups: Record<string, Participant[]> = {};
        enrolledParticipants.forEach(p => {
          const gNum = p.itemGroups?.[item.id] || 1;
          const key = `${p.teamId}_${gNum}`;
          if (!groups[key]) groups[key] = [];
          groups[key].push(p);
        });
        entries = Object.values(groups).map(members => {
          const leader = members.find(m => m.groupLeaderItemIds?.includes(item.id)) || members[0];
          const tab = (state.tabulation || []).find(t => t.itemId === item.id && t.participantId === leader.id);
          return {
            id: leader.id,
            chestNumber: leader.groupChestNumbers?.[item.id] || leader.chestNumber || '',
            codeLetter: tab?.codeLetter || ''
          };
        });
      } else {
        entries = enrolledParticipants.map(p => {
          const tab = (state.tabulation || []).find(t => t.itemId === item.id && t.participantId === p.id);
          return {
            id: p.id,
            chestNumber: p.chestNumber || '',
            codeLetter: tab?.codeLetter || ''
          };
        });
      }

      if (entries.length === 0) return;

      entries.sort((a, b) => {
        if (a.codeLetter && b.codeLetter) return a.codeLetter.localeCompare(b.codeLetter, undefined, { numeric: true });
        if (a.codeLetter) return -1;
        if (b.codeLetter) return 1;
        return String(a.chestNumber || '').localeCompare(String(b.chestNumber || ''), undefined, { numeric: true });
      });

      const assignment = (state.judgeAssignments || []).find(ja => ja.itemId === item.id);
      const assignedJudgeIds = (assignment?.judgeIds || []).filter(jid => validJudgeIds.size === 0 || validJudgeIds.has(jid));
      const judgeCount = assignedJudgeIds.length > 0 ? assignedJudgeIds.length : 1;

      const judgeHeaders = Array.from({ length: judgeCount }, (_, idx) => `<th style="text-align: center;">Judge ${idx + 1}</th>`).join('');
      const judgeEmptyCells = Array.from({ length: judgeCount }, () => '<td></td>').join('');
      const judgeSignatureBlocks = Array.from({ length: judgeCount }, (_, idx) => {
        const jId = assignedJudgeIds[idx];
        const judgeObj = jId ? (state.judges || []).find(j => j.id === jId) : undefined;
        const label = judgeCount > 1 ? `Judge ${idx + 1}` : 'Judge';
        const judgeNameDisplay = judgeObj?.name || '................................................';
        return `
                <div style="min-width: 220px; flex: 1; max-width: ${judgeCount === 1 ? '320px' : '360px'};">
                    <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--primary, #C21D2E); margin-bottom: 8px; letter-spacing: 0.5px;">
                        ${label}
                    </div>
                    <div style="font-size: 12px; font-weight: 600; margin-bottom: 12px; color: var(--text-primary, #2C3628);">
                        Name : <span style="font-family: monospace; letter-spacing: 1px; font-weight: normal;">${judgeNameDisplay}</span>
                    </div>
                    <div style="font-size: 12px; font-weight: 600; color: var(--text-primary, #2C3628);">
                        Sign : <span style="font-family: monospace; letter-spacing: 1px; font-weight: normal;">................................................</span>
                    </div>
                </div>
            `;
      }).join('');

      const signSection = `
            <div class="judge-signing-area" style="margin-top: 1.5rem; padding-top: 1rem; border-top: 1px dashed var(--border, #E0E2D9); display: flex; justify-content: ${judgeCount === 1 ? 'flex-end' : 'space-between'}; gap: 2rem; flex-wrap: wrap; page-break-inside: avoid;">
                ${judgeSignatureBlocks}
            </div>
        `;

      html += ` <div class="report-block" style="margin-bottom: 2rem; ${sheetCount > 0 && isPaginated ? 'page-break-before: always;' : ''}">
             <div class="block-header" style="background: var(--table-header); padding: 10px; border: 1px solid var(--border); border-bottom: none;">
                 <h3 style="margin:0;">${item.name} (${item.type})</h3>
                 <p style="margin:0; font-size: 12px; color: var(--text-muted, #666);">Category: ${getCategoryName(item.categoryId)} | Duration: ${item.duration || 0} min | Total Participants: ${entries.length}</p>
             </div>
             <table>
                 <thead>
                    <tr>
                        <th style="width: 50px; text-align: center;">Sl</th>
                        <th style="width: 120px; text-align: center;">Code Letter</th>
                        ${judgeHeaders}
                        <th style="width: 90px; text-align: center;">Total</th>
                    </tr>
                </thead>
                 <tbody>
                     ${entries.map((e, i) => `
                        <tr style="height: 32px;">
                            <td style="text-align: center;">${i + 1}</td>
                            <td style="font-weight: bold; text-align: center; color: #4338ca;">${e.codeLetter || '-'}</td>
                            ${judgeEmptyCells}
                            <td></td>
                        </tr>
                    `).join('')}
                 </tbody>
             </table>
             ${signSection}
        </div> `;
      sheetCount++;
    });

    if (sheetCount === 0) {
      html += '<p style="text-align: center; padding: 40px; color: #666;">No participant entries found for current filters.</p>';
    }

    setReportContent({ title: 'Valuation Sheet', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateProgramManual = () => {
    if (!state) return;
    const itemTypeFilter = globalFilters.itemType || [];
    const manualStyles = ` <style> .item-card { border: 1px solid #E0E2D9; border-radius: 12px; padding: 15px; margin-bottom: 15px; page-break-inside: avoid; } .badge { font-size: 9px; font-weight: 800; text-transform: uppercase; padding: 3px 8px; border-radius: 4px; border: 1px solid #eee; margin-right: 4px; } </style> `;
    let html = `${getStyles()}${manualStyles}${getWatermarkHTML()} <div style="text-align:center; padding: 50px 0;"> ${getBrandingHeaderHTML('Official Program Manual')} </div> `;
    state.categories.forEach(cat => {
      const items = state.items
        .filter(i => i.categoryId === cat.id && (itemTypeFilter.length === 0 || itemTypeFilter.some(t => t.toLowerCase() === (i.type || '').toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name));
      if (items.length === 0) return;
      html += ` <div class="page-break-before-always"> <h3>${cat.name}</h3> ${items.map(item => ` <div class="item-card"> <h4>${item.name}</h4> <p style="font-size:12px;color:#666">${item.description || 'Event description.'}</p> <div> <span class="badge" style="background:#12A89D;color:white">${item.type}</span> <span class="badge">${item.performanceType}</span> <span class="badge">🕒 ${item.duration} MIN</span> </div> </div> `).join('')} </div> `;
    });
    setReportContent({ title: 'Program Manual', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generatePrizeWinnersReport = () => {
    if (!state) return;
    const winnersMap = new Map<string, {
      id: string;
      name: string;
      chest: string;
      team: string;
      category: string;
      prizes: Record<number, string[]>;
      total: number;
    }>();

    const itemWinners: any[] = [];

    filteredResults.forEach(res => {
      const item = state.items.find(i => i.id === res.itemId);
      if (!item) return;

      const currentItemWinner: any = {
        name: item.name,
        category: getCategoryName(item.categoryId),
        prizes: { 1: [], 2: [], 3: [] }
      };

      let hasRelevantWinner = false;

      (res.winners || []).forEach(w => {
        if (!w.position || w.position > 3) return;
        const participant = (state.participants || []).find(p => p.id === w.participantId);
        if (!participant) return;
        if ((globalFilters?.teamId || []).length > 0 && !(globalFilters?.teamId || []).includes(participant.teamId)) return;

        hasRelevantWinner = true;
        const winnerSummary = `${participant.chestNumber}. ${participant.name}`;
        currentItemWinner.prizes[w.position].push(winnerSummary);

        if (!winnersMap.has(participant.id)) {
          winnersMap.set(participant.id, {
            id: participant.id,
            name: participant.name,
            chest: participant.chestNumber,
            team: getTeamName(participant.teamId),
            category: getCategoryName(participant.categoryId),
            prizes: { 1: [], 2: [], 3: [] },
            total: 0
          });
        }

        const data = winnersMap.get(participant.id)!;
        data.prizes[w.position].push(item.name);

        let points = 0;
        if (w.position === 1) points = item.points.first;
        else if (w.position === 2) points = item.points.second;
        else if (w.position === 3) points = item.points.third;

        if (w.gradeId) {
          const gradeConfig = item.type === ItemType.SINGLE ? state.gradePoints.single : state.gradePoints.group;
          const grade = gradeConfig.find(g => g.id === w.gradeId);
          if (grade) {
            points += (item.gradePointsOverride?.[grade.id] ?? grade.points);
          }
        }
        data.total += points;
      });

      if (hasRelevantWinner) {
        itemWinners.push(currentItemWinner);
      }
    });

    const sortedParticipants = Array.from(winnersMap.values()).sort((a, b) => a.chest.localeCompare(b.chest, undefined, { numeric: true }));
    const sortedItems = itemWinners.sort((a, b) => a.name.localeCompare(b.name));

    const formatItemList = (list: string[]) => {
      if (!list || list.length === 0) return '<span style="opacity:0.3">-</span>';
      return list.map((item, i) => `
            <div class="item-row">
                <span class="item-num">${i + 1}.</span>
                <span>${item}</span>
            </div>
        `).join('');
    };

    const formatItemListSimple = (list: string[]) => {
      if (!list || list.length === 0) return '<span style="opacity:0.3">-</span>';
      return list.map(item => `
            <div class="item-row">
                <span>${item}</span>
            </div>
        `).join('');
    };

    let html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Merit List - Prize Holders')}<h3>Individual Merit Standings</h3>`;
    html += `
        <table style="width: 100%;">
            <thead>
                <tr>
                    <th style="width: 25%;">Participant Identity</th>
                    <th style="width: 25%;">1st Place Items</th>
                    <th style="width: 25%;">2nd Place Items</th>
                    <th style="width: 25%;">3rd Place Items</th>
                </tr>
            </thead>
            <tbody>
                ${sortedParticipants.map(w => `
                    <tr>
                        <td>
                            <div class="font-bold">${w.name}</div>
                            <div style="font-size: 10px; color: #666;">
                                Chest: ${w.chest} | Team: ${w.team} <br/>
                                Category: ${w.category}
                            </div>
                        </td>
                        <td>${formatItemList(w.prizes[1])}</td>
                        <td>${formatItemList(w.prizes[2])}</td>
                        <td>${formatItemList(w.prizes[3])}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    html += `<div class="section-divider"></div><h3>Item-wise Winners</h3>`;
    html += `
        <table style="width: 100%;">
            <thead>
                <tr>
                    <th style="width: 20%;">Item & Category</th>
                    <th style="width: 26.6%;">1st Prize Holder</th>
                    <th style="width: 26.6%;">2nd Prize Holder</th>
                    <th style="width: 26.6%;">3rd Prize Holder</th>
                </tr>
            </thead>
            <tbody>
                ${sortedItems.map(item => `
                    <tr>
                        <td>
                            <div class="font-bold">${item.name}</div>
                            <div style="font-size: 9px; color: #666; text-transform: uppercase;">${item.category}</div>
                        </td>
                        <td>${formatItemListSimple(item.prizes[1])}</td>
                        <td>${formatItemListSimple(item.prizes[2])}</td>
                        <td>${formatItemListSimple(item.prizes[3])}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    if (sortedParticipants.length === 0) {
      html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Merit List')}<p class="text-center" style="padding: 50px; opacity: 0.5;">No prize holders recorded in declared results yet.</p>`;
    }

    setReportContent({ title: 'Prize Holders - Comprehensive Report', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateScheduleReport = () => {
    if (!state) return;

    const scheduleReportStyles = `
      <style>
        .schedule-stat-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }
        .schedule-stat-card { background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 8px 14px; font-size: 11px; }
        .schedule-stat-card strong { color: var(--primary); font-size: 14px; display: block; }
        .badge-type { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 800; text-transform: uppercase; }
        .badge-onstage { background: #dbeafe; color: #1d4ed8; border: 1px solid #bfdbfe; }
        .badge-offstage { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
        .time-badge { font-weight: 800; color: #1e293b; font-size: 12px; }
        .time-end { font-size: 10px; color: #64748b; font-weight: 600; }
        .duration-pill { display: inline-block; background: #fef3c7; color: #92400e; border: 1px solid #fde68a; padding: 2px 6px; border-radius: 12px; font-size: 9px; font-weight: 800; white-space: nowrap; }
      </style>
    `;

    let html = `${getStyles()}${scheduleReportStyles}${getWatermarkHTML()}${getBrandingHeaderHTML('Official Event Schedule')}<h3>Festival Programme Timeline</h3>`;

    if (filteredSchedule.length === 0) {
      html += `<p class="text-center" style="padding: 50px; opacity: 0.5;">No scheduled events match current filters.</p>`;
    } else {
      const totalDurationMins = filteredSchedule.reduce((sum, ev) => {
        const item = state.items.find(i => i.id === ev.itemId);
        return sum + ((item?.duration && Number(item.duration) > 0) ? Number(item.duration) : 30);
      }, 0);
      const uniqueDays = Array.from(new Set(filteredSchedule.map(s => s.date))).length;
      const uniqueStages = Array.from(new Set(filteredSchedule.map(s => s.stage))).length;

      html += `
          <div class="schedule-stat-grid">
            <div class="schedule-stat-card">
              <span>Total Scheduled Items</span>
              <strong>${filteredSchedule.length} Programmes</strong>
            </div>
            <div class="schedule-stat-card">
              <span>Festival Days</span>
              <strong>${uniqueDays} Days</strong>
            </div>
            <div class="schedule-stat-card">
              <span>Performance Stages</span>
              <strong>${uniqueStages} Venues</strong>
            </div>
            <div class="schedule-stat-card">
              <span>Total Stage Runtime</span>
              <strong>${Math.floor(totalDurationMins / 60)}h ${totalDurationMins % 60}m</strong>
            </div>
          </div>
          <table style="width: 100%;">
            <thead>
              <tr>
                <th style="width: 5%;">#</th>
                <th style="width: 12%;">Date / Day</th>
                <th style="width: 22%;">Programme Timing</th>
                <th style="width: 10%;">Duration</th>
                <th style="width: 23%;">Item Name</th>
                <th style="width: 13%;">Category / Zone</th>
                <th style="width: 15%;">Stage / Venue</th>
              </tr>
            </thead>
            <tbody>
              ${filteredSchedule.map((ev, idx) => {
                const item = state.items.find(i => i.id === ev.itemId);
                const category = state.categories.find(c => c.id === ev.categoryId);
                const duration = (item?.duration && Number(item.duration) > 0) ? Number(item.duration) : 30;
                const startMins = parseTimeToMinutes(ev.time);
                const endMins = startMins + duration;
                const endTimeStr = formatMinutesToTime(endMins);
                const isOnStage = item?.performanceType === PerformanceType.ON_STAGE;

                return `
                    <tr>
                      <td style="text-align: center; opacity: 0.6; font-size: 10px; font-weight: bold;">${idx + 1}</td>
                      <td style="font-weight: 700;">${ev.date}</td>
                      <td>
                        <div class="time-badge">${ev.time}</div>
                        <div class="time-end">to ${endTimeStr}</div>
                      </td>
                      <td>
                        <span class="duration-pill">⏱ ${duration} min</span>
                      </td>
                      <td>
                        <div style="font-weight: 800; font-size: 13px; color: var(--primary);">${item?.code ? `[${item.code}] ` : ''}${item?.name || '-'}</div>
                        <div style="margin-top: 2px;">
                          <span class="badge-type ${isOnStage ? 'badge-onstage' : 'badge-offstage'}">
                            ${isOnStage ? '🎤 On Stage' : '📝 Off Stage'}
                          </span>
                        </div>
                      </td>
                      <td style="font-weight: 600; font-size: 11px;">${category?.name || '-'}</td>
                      <td style="font-weight: 700; color: #0284c7;">${ev.stage}</td>
                    </tr>
                  `;
              }).join('')}
            </tbody>
          </table>
        `;
    }

    setReportContent({ title: 'Event Schedule & Timetable Report', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateTeamsAndParticipantsReport = (paginated: boolean) => {
    if (!state) return;

    const teamReportStyles = `
      <style>
        .team-report-block { margin-bottom: 2.5rem; page-break-inside: avoid; }
        .team-banner { 
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            border: 2px solid var(--primary);
            border-radius: 12px;
            padding: 16px 20px;
            margin-bottom: 15px;
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
        }
        .team-title-group { display: flex; align-items: center; gap: 14px; }
        .team-badge-circle {
            width: 44px;
            height: 44px;
            background: var(--primary);
            color: #fff;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 18px;
            font-weight: 900;
            font-family: 'Roboto Slab', serif;
            text-transform: uppercase;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        .team-name-text { 
            font-family: 'Roboto Slab', serif; 
            font-size: 20px; 
            font-weight: 800; 
            color: var(--primary); 
            text-transform: uppercase; 
            margin: 0;
            letter-spacing: -0.5px;
        }
        .team-leaders-line { font-size: 11px; color: #475569; margin-top: 4px; font-weight: 600; }
        .team-stats-pills { display: flex; flex-wrap: wrap; gap: 8px; }
        .stat-pill { 
            background: #fff; 
            border: 1px solid var(--border); 
            padding: 5px 12px; 
            border-radius: 20px; 
            font-size: 11px; 
            font-weight: 700; 
            color: var(--text-primary);
            display: flex;
            align-items: center;
            gap: 5px;
            box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
        }
        .role-pill {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 8px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-left: 6px;
            vertical-align: middle;
        }
        .role-leader { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
        .role-assistant { background: #e0e7ff; color: #4338ca; border: 1px solid #c7d2fe; }
        .item-chip-small {
            display: inline-block;
            background: #f1f5f9;
            border: 1px solid #e2e8f0;
            padding: 2px 7px;
            border-radius: 4px;
            font-size: 9px;
            font-weight: 600;
            color: #334155;
            margin: 1px 2px;
        }
        .item-chip-group { background: #fef3c7; border-color: #fde68a; color: #92400e; }
        .overview-table th { background: #f1f5f9 !important; }
      </style>
    `;

    let html = `${getStyles()}${teamReportStyles}${getWatermarkHTML()}${getBrandingHeaderHTML('Teams & Participants Directory')}`;

    if (filteredTeams.length === 0) {
      html += `<p class="text-center" style="padding: 50px; opacity: 0.5;">No teams match the active filters.</p>`;
      setReportContent({ title: 'Teams & Participants Roster', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    html += `
      <div style="margin-bottom: 2.5rem;">
        <h3 style="margin-bottom: 10px;">Delegation Summary Overview</h3>
        <table class="overview-table">
          <thead>
            <tr>
              <th style="width: 5%;">Sl</th>
              <th style="width: 25%;">Team Name</th>
              <th style="width: 20%;">Team Leader</th>
              <th style="width: 20%;">Assistant Coordinator</th>
              <th style="width: 15%; text-align: center;">Enrolled Delegates</th>
              <th style="width: 15%; text-align: center;">Unique Items</th>
            </tr>
          </thead>
          <tbody>
            ${filteredTeams.map((team, idx) => {
              const teamParts = (state.participants || []).filter(p => p.teamId === team.id);
              const leader = teamParts.find(p => p.role === 'leader');
              const assistant = teamParts.find(p => p.role === 'assistant');
              const teamItemIds = new Set<string>();
              teamParts.forEach(p => (p.itemIds || []).forEach(id => teamItemIds.add(id)));

              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td style="font-weight: 800; color: var(--primary); text-transform: uppercase;">${team.name}</td>
                  <td>${leader ? `<span style="font-weight:700;">${leader.name}</span>` : '<span style="opacity:0.4;">Not Assigned</span>'}</td>
                  <td>${assistant ? `<span style="font-weight:700;">${assistant.name}</span>` : '<span style="opacity:0.4;">Not Assigned</span>'}</td>
                  <td style="text-align: center; font-weight: 800; font-size: 13px; color: var(--secondary);">${teamParts.length}</td>
                  <td style="text-align: center; font-weight: 700;">${teamItemIds.size}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    filteredTeams.forEach((team, teamIndex) => {
      const teamParticipants = filteredParticipants
        .filter(p => p.teamId === team.id)
        .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));

      const allTeamParts = (state.participants || []).filter(p => p.teamId === team.id);
      const leader = allTeamParts.find(p => p.role === 'leader');
      const assistant = allTeamParts.find(p => p.role === 'assistant');

      const uniqueItems = new Set<string>();
      teamParticipants.forEach(p => (p.itemIds || []).forEach(id => uniqueItems.add(id)));

      const catCount: Record<string, number> = {};
      teamParticipants.forEach(p => {
        const cName = getCategoryName(p.categoryId);
        catCount[cName] = (catCount[cName] || 0) + 1;
      });
      const catSummary = Object.entries(catCount).map(([c, count]) => `${c}: <strong>${count}</strong>`).join(' &nbsp;•&nbsp; ');
      const blockClass = paginated && teamIndex > 0 ? 'team-report-block page-break-before-always' : 'team-report-block';

      html += `
        <div class="${blockClass}">
          <div class="team-banner">
            <div class="team-title-group">
              <div class="team-badge-circle">${team.name.charAt(0)}</div>
              <div>
                <h3 class="team-name-text">${team.name}</h3>
                <div class="team-leaders-line">
                  <strong>Official Leader:</strong> ${leader ? leader.name : '<span style="opacity:0.5;">None</span>'} 
                  ${assistant ? ` &nbsp;|&nbsp; <strong>Assistant:</strong> ${assistant.name}` : ''}
                </div>
              </div>
            </div>
            <div class="team-stats-pills">
              <div class="stat-pill"><strong>${teamParticipants.length}</strong> Delegates</div>
              <div class="stat-pill"><strong>${uniqueItems.size}</strong> Items Registered</div>
              ${catSummary ? `<div class="stat-pill" style="opacity:0.9;">${catSummary}</div>` : ''}
            </div>
          </div>
          ${teamParticipants.length > 0 ? `
            <table>
              <thead>
                <tr>
                  <th style="width: 5%;">Sl</th>
                  <th style="width: 10%;">Chest No</th>
                  <th style="width: 24%;">Participant Name</th>
                  <th style="width: 14%;">Category</th>
                  <th style="width: 12%;">Place</th>
                  <th style="width: 27%;">Registered Items</th>
                  <th style="width: 8%; text-align: center;">Count</th>
                </tr>
              </thead>
              <tbody>
                ${teamParticipants.map((p, idx) => {
                  const catName = getCategoryName(p.categoryId);
                  const regItems = (p.itemIds || []).map(id => (state.items || []).find(i => i.id === id)).filter(Boolean) as Item[];
                  let roleBadge = '';
                  if (p.role === 'leader') roleBadge = '<span class="role-pill role-leader">Leader</span>';
                  else if (p.role === 'assistant') roleBadge = '<span class="role-pill role-assistant">Assistant</span>';
                  return `
                    <tr>
                      <td>${idx + 1}</td>
                      <td style="font-weight: 800; color: var(--primary);">${p.chestNumber || '-'}</td>
                      <td>
                        <div style="font-weight: 700; display: inline-flex; align-items: center;">
                          ${p.name} ${roleBadge}
                        </div>
                      </td>
                      <td>${catName}</td>
                      <td>${p.place || '-'}</td>
                      <td>
                        ${regItems.length > 0 ? regItems.map(it => `
                          <span class="item-chip-small ${it.type === ItemType.GROUP ? 'item-chip-group' : ''}" title="${it.type} • ${it.performanceType}">
                            ${it.name}
                          </span>
                        `).join('') : '<span style="opacity: 0.35; font-size: 11px;">No items</span>'}
                      </td>
                      <td style="text-align: center; font-weight: 800; color: var(--secondary);">${regItems.length}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          ` : '<p style="padding: 15px; font-style: italic; opacity: 0.5;">No participants found for this team matching current filters.</p>'}
        </div>
      `;
    });

    setReportContent({ title: 'Teams & Participants Roster', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateChecklistMatrix = () => {
    if (!state) return;
    const CHUNK_SIZE = 13;

    let html = `${getStyles()}
      <style>
        .matrix-table { border-collapse: collapse; width: 100%; font-size: 10px; table-layout: fixed; margin-bottom: 12px; }
        .matrix-table th, .matrix-table td { border: 1px solid #E0E2D9; padding: 4px; text-align: center; }
        .matrix-header-cell { height: 155px; vertical-align: bottom; padding: 8px 2px !important; width: 34px; min-width: 32px; max-width: 38px; position: relative; background: #f8fafc; }
        .matrix-header-text-container {
            writing-mode: vertical-rl;
            transform: rotate(180deg);
            white-space: nowrap;
            text-align: left;
            font-weight: 800;
            font-size: 9px;
            color: var(--primary);
            text-transform: uppercase;
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: flex-start;
        }
        .participant-name-cell { text-align: left !important; font-weight: 700; width: 190px; min-width: 170px; max-width: 210px; padding-left: 8px !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .check-mark { font-family: serif; font-weight: bold; color: var(--brand-green); font-size: 14px; }
        .matrix-chunk-header { display: flex; justify-content: space-between; align-items: center; margin-top: 15px; margin-bottom: 8px; }
        .matrix-chunk-header h4 { margin: 0; }
        .matrix-chunk-badge { font-size: 10px; font-weight: 800; color: #6366f1; background: #e0e7ff; padding: 3px 8px; border-radius: 6px; }
        @media print {
            .matrix-page-break { page-break-before: always !important; break-before: page !important; margin-top: 15px !important; }
            .matrix-table { width: 100% !important; page-break-inside: auto !important; }
            .matrix-table tr { page-break-inside: avoid !important; break-inside: avoid !important; }
        }
      </style>
    ${getWatermarkHTML()}${getBrandingHeaderHTML('Registration Matrix')}<h3>Participant Registry Matrix</h3>`;

    (state.categories || []).forEach(cat => {
      const itemTypeFilter = globalFilters?.itemType || [];
      const items = (state.items || [])
        .filter(i => i.categoryId === cat.id && (itemTypeFilter.length === 0 || itemTypeFilter.some(t => t.toLowerCase() === (i.type || '').toLowerCase())))
        .sort((a, b) => a.name.localeCompare(b.name));
      if (items.length === 0) return;

      const isGZone = Boolean(cat.isGeneralCategory) || /g[\s_-]?zone|general/i.test(cat.name);
      const itemIdSet = new Set(items.map(i => i.id));
      const catParticipants = filteredParticipants
        .filter(p => (isGZone ? true : (p.categoryId === cat.id || (p.itemIds || []).some(id => itemIdSet.has(id)))))
        .sort((a, b) => a.chestNumber.localeCompare(b.chestNumber, undefined, { numeric: true }));
      if (catParticipants.length === 0) return;

      const numChunks = Math.ceil(items.length / CHUNK_SIZE);
      for (let c = 0; c < numChunks; c++) {
        const chunkItems = items.slice(c * CHUNK_SIZE, (c + 1) * CHUNK_SIZE);
        const startNum = c * CHUNK_SIZE + 1;
        const endNum = Math.min((c + 1) * CHUNK_SIZE, items.length);
        const hasMultipleChunks = numChunks > 1;
        const isLastChunk = c === numChunks - 1;
        const breakCls = c > 0 || isPaginated ? 'page-break-before-always matrix-page-break' : '';

        html += `
                <div class="report-block ${breakCls}">
                    <div class="matrix-chunk-header">
                        <h4>${cat.name} ${hasMultipleChunks ? `<span style="font-size:11px; font-weight:700; color:#475569;">(Part ${c + 1} of ${numChunks}: Items ${startNum}–${endNum})</span>` : ''}</h4>
                        ${hasMultipleChunks ? `<span class="matrix-chunk-badge">Page ${c + 1}/${numChunks}</span>` : ''}
                    </div>
                    <table class="matrix-table">
                        <thead>
                            <tr>
                                <th class="participant-name-cell">Participant Identity</th>
                                ${chunkItems.map(i => `
                                    <th class="matrix-header-cell">
                                        <div class="matrix-header-text-container">
                                            ${i.name}
                                        </div>
                                    </th>
                                `).join('')}
                                ${isLastChunk ? '<th style="width: 40px; font-weight: 800;">Total</th>' : ''}
                            </tr>
                        </thead>
                        <tbody>
                            ${catParticipants.map(p => {
                              const otherCat = p.categoryId !== cat.id ? (state.categories || []).find(ct => ct.id === p.categoryId)?.name : null;
                              const catTag = otherCat ? `<span style="font-size: 8px; font-weight: 700; opacity: 0.7; margin-left: 4px; color: #6366f1;">(${otherCat})</span>` : '';
                              const totalForCat = items.filter(i => (p.itemIds || []).includes(i.id)).length;
                              return `
                                    <tr>
                                        <td class="participant-name-cell">${p.chestNumber} - ${p.name}${catTag}</td>
                                        ${chunkItems.map(i => `
                                            <td>${(p.itemIds || []).includes(i.id) && showEnrollmentMarks ? '<span class="check-mark">&#10003;</span>' : ''}</td>
                                        `).join('')}
                                        ${isLastChunk ? `<td style="font-weight: 800; color: ${totalForCat > 0 ? 'var(--secondary)' : '#aaa'};">${totalForCat}</td>` : ''}
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            `;
      }
    });

    setReportContent({ title: 'Checklist Matrix', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateTeamChecklistMatrix = (teamFilterId?: string) => {
    if (!state) return;

    const targetTeams = teamFilterId ? filteredTeams.filter(t => t.id === teamFilterId) : filteredTeams;

    if (targetTeams.length === 0) {
      const html = `${getStyles()}${getWatermarkHTML()}${getBrandingHeaderHTML('Team Checklist Matrix')}<p style="padding: 50px; text-align: center; opacity: 0.5;">No teams match the current filters.</p>`;
      setReportContent({ title: 'Team Checklist Matrix', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    const gCategories = (state.categories || []).filter(c => c.isGeneralCategory || /g[\s_-]?zone|general/i.test(c.name));
    const regularCategories = (state.categories || []).filter(c => !gCategories.some(gc => gc.id === c.id));
    const subCategories = regularCategories.filter(c => /sub/i.test(c.name));
    const highCategories = regularCategories.filter(c => !subCategories.some(sc => sc.id === c.id) && /high|senior/i.test(c.name));
    const remaining = regularCategories.filter(c => !subCategories.some(sc => sc.id === c.id) && !highCategories.some(hc => hc.id === c.id));

    if (subCategories.length === 0 && remaining.length > 0) subCategories.push(remaining.shift()!);
    if (highCategories.length === 0 && remaining.length > 0) highCategories.push(remaining.shift()!);
    if (remaining.length > 0) highCategories.push(...remaining);

    const subCatIdSet = new Set(subCategories.map(c => c.id));
    const highCatIdSet = new Set(highCategories.map(c => c.id));
    const gCatIdSet = new Set(gCategories.map(c => c.id));

    const itemTypeFilter = globalFilters?.itemType || [];
    const perfFilter = globalFilters?.performanceType || [];
    const itemFilter = globalFilters?.itemId || [];

    const matchesItemFilters = (item: Item) =>
      !(
        (itemFilter.length > 0 && !itemFilter.includes(item.id)) ||
        (perfFilter.length > 0 && !perfFilter.includes(item.performanceType)) ||
        (itemTypeFilter.length > 0 && !itemTypeFilter.some(t => t.toLowerCase() === (item.type || '').toLowerCase()))
      );

    const subItems = (state.items || []).filter(i => subCatIdSet.has(i.categoryId) && matchesItemFilters(i)).sort((a, b) => a.name.localeCompare(b.name));
    const highItems = (state.items || []).filter(i => highCatIdSet.has(i.categoryId) && matchesItemFilters(i)).sort((a, b) => a.name.localeCompare(b.name));
    const gItems = (state.items || []).filter(i => gCatIdSet.has(i.categoryId) && matchesItemFilters(i)).sort((a, b) => a.name.localeCompare(b.name));

    const matrixStyles = `
      <style>
        .team-matrix-container { margin-bottom: 3.5rem; page-break-inside: avoid; }
        .team-matrix-banner {
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            border: 2px solid var(--primary);
            border-radius: 14px;
            padding: 16px 20px;
            margin-bottom: 18px;
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
        }
        .team-matrix-title-group { display: flex; align-items: center; gap: 14px; }
        .team-avatar-box {
            width: 46px;
            height: 46px;
            background: var(--primary);
            color: #fff;
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            font-weight: 900;
            font-family: 'Roboto Slab', serif;
            text-transform: uppercase;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        .team-name-heading {
            font-family: 'Roboto Slab', serif;
            font-size: 20px;
            font-weight: 900;
            color: var(--primary);
            text-transform: uppercase;
            margin: 0;
            letter-spacing: -0.5px;
        }
        .team-subline { font-size: 11px; color: #475569; margin-top: 3px; font-weight: 600; }
        .team-pills { display: flex; flex-wrap: wrap; gap: 6px; }
        .team-pill {
            background: #fff;
            border: 1px solid var(--border);
            padding: 4px 10px;
            border-radius: 20px;
            font-size: 10px;
            font-weight: 700;
            color: var(--text-primary);
            box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        }
        .zone-matrix-section {
            margin-top: 18px;
            margin-bottom: 26px;
            page-break-inside: avoid;
        }
        .zone-header-strip {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 9px 15px;
            border-radius: 8px;
            margin-bottom: 8px;
            border: 1px solid var(--border);
        }
        .zone-strip-sub { background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
        .zone-strip-high { background: #eef2ff; border-color: #c7d2fe; color: #3730a3; }
        .zone-strip-gzone { background: #fff7ed; border-color: #fed7aa; color: #9a3412; }
        .zone-title-text { font-family: 'Roboto Slab', serif; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
        .zone-meta-text { font-size: 10px; font-weight: 700; opacity: 0.85; text-transform: uppercase; }
        
        .matrix-scroll-wrapper {
            overflow-x: auto;
            max-width: 100%;
            border: 1px solid var(--border);
            border-radius: 8px;
            background: #fff;
            margin-bottom: 12px;
            -webkit-overflow-scrolling: touch;
        }
        .team-matrix-table {
            border-collapse: collapse;
            width: 100%;
            min-width: 100%;
            font-size: 10px;
            table-layout: auto !important;
        }
        .team-matrix-table th, .team-matrix-table td {
            border: 1px solid var(--border);
            padding: 4px 6px;
            text-align: center;
        }
        .team-matrix-header-cell {
            height: 155px;
            vertical-align: bottom;
            padding: 8px 2px !important;
            width: 32px;
            min-width: 30px;
            max-width: 36px;
            position: relative;
            background: #f8fafc;
        }
        .team-matrix-header-text {
            writing-mode: vertical-rl;
            transform: rotate(180deg);
            white-space: nowrap;
            text-align: left;
            font-weight: 800;
            font-size: 9px;
            color: var(--primary);
            text-transform: uppercase;
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: flex-start;
        }
        .part-id-cell {
            text-align: left !important;
            font-weight: 700;
            min-width: 180px;
            max-width: 230px;
            padding-left: 8px !important;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            background: #fff;
        }
        .tier-pill {
            display: inline-block;
            font-size: 8px;
            font-weight: 800;
            text-transform: uppercase;
            padding: 1px 5px;
            border-radius: 4px;
            margin-left: 4px;
            vertical-align: middle;
        }
        .tier-sub { background: #d1fae5; color: #065f46; border: 1px solid #a7f3d0; }
        .tier-high { background: #e0e7ff; color: #3730a3; border: 1px solid #c7d2fe; }
        .tier-general { background: #ffedd5; color: #9a3412; border: 1px solid #fed7aa; }
        .check-mark {
            font-family: serif;
            font-weight: 900;
            color: var(--brand-green);
            font-size: 13px;
            line-height: 1;
            display: inline-block;
        }
        .empty-box {
            display: inline-block;
            width: 11px;
            height: 11px;
            border: 1px solid #cbd5e1;
            border-radius: 2px;
        }
        .total-badge-col {
            font-weight: 800;
            background: #f8fafc;
            color: var(--secondary);
            font-size: 10px;
            min-width: 44px;
        }
        .summary-row td {
            background: #f1f5f9 !important;
            font-weight: 800;
            font-size: 10px;
            color: var(--primary);
            border-top: 2px solid var(--border);
        }
        .team-nav-anchors {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px;
            justify-content: center;
            margin-bottom: 25px;
            padding: 10px 14px;
            background: #f8fafc;
            border: 1px solid var(--border);
            border-radius: 10px;
        }
        .team-nav-btn {
            display: inline-block;
            padding: 5px 12px;
            border-radius: 6px;
            background: #fff;
            border: 1px solid var(--border);
            font-size: 10px;
            font-weight: 800;
            color: var(--primary);
            text-transform: uppercase;
            text-decoration: none;
            transition: all 0.2s ease;
        }
        .team-nav-btn:hover {
            background: var(--primary);
            color: #fff !important;
        }
        @media print {
            .matrix-scroll-wrapper { overflow: visible !important; border: none; }
            .team-matrix-container { page-break-inside: auto !important; }
            .zone-matrix-section { page-break-inside: auto !important; break-inside: auto !important; }
            .matrix-page-break { page-break-before: always !important; break-before: page !important; margin-top: 15px !important; }
            .page-break-before-always { page-break-before: always !important; break-before: page !important; }
            .team-matrix-table { width: 100% !important; page-break-inside: auto !important; table-layout: fixed !important; }
            .team-matrix-table tr { page-break-inside: avoid !important; break-inside: avoid !important; }
            .team-nav-anchors { display: none !important; }
        }
      </style>
    `;

    const CHUNK_SIZE = 13;

    const renderZoneMatrix = (zoneTitle: string, stripCls: string, items: Item[], participants: Participant[], isCombined: boolean) => {
      if (items.length === 0) {
        return `
          <div class="zone-matrix-section">
              <div class="zone-header-strip ${stripCls}">
                  <span class="zone-title-text">${zoneTitle} Matrix</span>
                  <span class="zone-meta-text">0 Items Configured</span>
              </div>
              <p style="padding: 10px; font-style: italic; color: #888; font-size: 11px;">No items configured for this zone matching active filters.</p>
          </div>
        `;
      }
      if (participants.length === 0) {
        return `
          <div class="zone-matrix-section">
              <div class="zone-header-strip ${stripCls}">
                  <span class="zone-title-text">${zoneTitle} Matrix</span>
                  <span class="zone-meta-text">${items.length} Items &nbsp;•&nbsp; 0 Delegates</span>
              </div>
              <p style="padding: 10px; font-style: italic; color: #888; font-size: 11px;">No participants enrolled for this team in ${zoneTitle}.</p>
          </div>
        `;
      }

      const itemTotals: Record<string, number> = {};
      items.forEach(item => {
        let cnt = 0;
        participants.forEach(p => { if ((p.itemIds || []).includes(item.id)) cnt++; });
        itemTotals[item.id] = cnt;
      });

      const numChunks = Math.ceil(items.length / CHUNK_SIZE);
      let sectionsHtml = '';

      for (let c = 0; c < numChunks; c++) {
        const chunkItems = items.slice(c * CHUNK_SIZE, (c + 1) * CHUNK_SIZE);
        const startNum = c * CHUNK_SIZE + 1;
        const endNum = Math.min((c + 1) * CHUNK_SIZE, items.length);
        const hasMultipleChunks = numChunks > 1;
        const isLastChunk = c === numChunks - 1;
        const partLabel = hasMultipleChunks ? ` (Part ${c + 1} of ${numChunks}: Items ${startNum}–${endNum})` : '';
        const breakCls = c > 0 ? 'page-break-before-always matrix-page-break' : '';

        sectionsHtml += `
          <div class="zone-matrix-section ${breakCls}">
              <div class="zone-header-strip ${stripCls}">
                  <span class="zone-title-text">${zoneTitle} Checklist Matrix${partLabel}</span>
                  <span class="zone-meta-text">${hasMultipleChunks ? `Items ${startNum}–${endNum} of ${items.length}` : `${items.length} Items`} &nbsp;•&nbsp; ${participants.length} Delegates ${isCombined ? '(Combined Tier)' : ''}</span>
              </div>
              <div class="matrix-scroll-wrapper">
                  <table class="team-matrix-table">
                      <thead>
                          <tr>
                              <th class="part-id-cell" style="background: #f8fafc; width: 190px;">
                                  Participant Identity (Chest No & Name)
                              </th>
                              ${chunkItems.map(item => `
                                  <th class="team-matrix-header-cell" title="${item.name} (${item.type} - ${item.performanceType})">
                                      <div class="team-matrix-header-text">
                                          ${item.code ? `<span style="opacity: 0.6; font-size: 8px;">#${item.code} </span>` : ''}
                                          <span>${item.name}</span>
                                          <span style="opacity: 0.6; font-size: 8px; margin-top: 2px;">(${item.type === ItemType.GROUP ? 'G' : 'S'})</span>
                                      </div>
                                  </th>
                              `).join('')}
                              ${isLastChunk ? `
                                <th class="total-badge-col" style="vertical-align: middle; padding: 4px; width: 44px;">
                                    Total
                                </th>
                              ` : ''}
                          </tr>
                      </thead>
                      <tbody>
                          ${participants.map(p => {
                            const totalEnrolled = items.filter(it => (p.itemIds || []).includes(it.id)).length;
                            let tierBadge = '';
                            if (isCombined) {
                              const isSub = subCatIdSet.has(p.categoryId);
                              const isHigh = highCatIdSet.has(p.categoryId);
                              if (isSub) tierBadge = '<span class="tier-pill tier-sub">Sub</span>';
                              else if (isHigh) tierBadge = '<span class="tier-pill tier-high">High</span>';
                              else tierBadge = '<span class="tier-pill tier-general">G-Zone</span>';
                            }
                            return `
                                  <tr>
                                      <td class="part-id-cell">
                                          <span style="font-weight: 800; color: var(--primary); margin-right: 4px;">${p.chestNumber || '-'}</span>
                                          <span style="color: var(--text-primary); font-weight: 700;">${p.name}</span>
                                          ${tierBadge}
                                      </td>
                                      ${chunkItems.map(item => `
                                              <td>
                                                  ${(p.itemIds || []).includes(item.id) ? (showEnrollmentMarks ? '<span class="check-mark">&#10004;</span>' : '<span class="empty-box"></span>') : ''}
                                              </td>
                                          `).join('')}
                                      ${isLastChunk ? `
                                        <td class="total-badge-col" style="font-weight: 800; color: ${totalEnrolled > 0 ? 'var(--secondary)' : '#aaa'};">
                                            ${totalEnrolled}
                                        </td>
                                      ` : ''}
                                  </tr>
                              `;
                          }).join('')}
                      </tbody>
                      <tfoot>
                          <tr class="summary-row">
                              <td class="part-id-cell" style="font-weight: 800; text-transform: uppercase;">
                                  Team Enrolled Total
                              </td>
                              ${chunkItems.map(item => `
                                  <td>${itemTotals[item.id] || 0}</td>
                              `).join('')}
                              ${isLastChunk ? `
                                <td class="total-badge-col" style="color: var(--primary);">
                                    ${participants.reduce((acc, p) => acc + items.filter(it => (p.itemIds || []).includes(it.id)).length, 0)}
                                </td>
                              ` : ''}
                          </tr>
                      </tfoot>
                  </table>
              </div>
          </div>
        `;
      }
      return sectionsHtml;
    };

    let html = `${getStyles()}${matrixStyles}${getWatermarkHTML()}${getBrandingHeaderHTML('Team Checklist Matrix - Sub, High & G Zones')}`;

    if (targetTeams.length > 1) {
      html += `
        <div class="team-nav-anchors">
            <span style="font-size: 10px; font-weight: 800; color: #64748b; margin-right: 4px; text-transform: uppercase;">Jump to Team:</span>
            ${targetTeams.map(t => `<a href="#team-${t.id}" class="team-nav-btn">${t.name}</a>`).join('')}
        </div>
      `;
    }

    targetTeams.forEach((team, idx) => {
      const teamParticipants = (state.participants || []).filter(p => p.teamId === team.id);
      const leader = teamParticipants.find(p => p.role === 'leader');
      const assistant = teamParticipants.find(p => p.role === 'assistant');

      const subParts = teamParticipants
        .filter(p => subCatIdSet.has(p.categoryId) || (p.itemIds || []).some(id => subItems.some(it => it.id === id)))
        .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
      const highParts = teamParticipants
        .filter(p => highCatIdSet.has(p.categoryId) || (p.itemIds || []).some(id => highItems.some(it => it.id === id)))
        .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
      const directGParts = teamParticipants
        .filter(p => gCatIdSet.has(p.categoryId) || (p.itemIds || []).some(id => gItems.some(it => it.id === id)))
        .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
      const gParts = directGParts.length > 0
        ? directGParts
        : [...teamParticipants].sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));

      const uniqueRegItems = new Set<string>();
      teamParticipants.forEach(p => (p.itemIds || []).forEach(id => uniqueRegItems.add(id)));

      const containerCls = isPaginated && idx > 0 ? 'report-block team-matrix-container page-break-before-always' : 'report-block team-matrix-container';

      html += `
        <div class="${containerCls}" id="team-${team.id}">
          <div class="team-matrix-banner">
            <div class="team-matrix-title-group">
              <div class="team-avatar-box">${team.name.charAt(0)}</div>
              <div>
                <h3 class="team-name-heading">${team.name}</h3>
                <div class="team-subline">
                  <strong>Official Leader:</strong> ${leader ? leader.name : '<span style="opacity:0.5;">None</span>'} 
                  ${assistant ? ` &nbsp;|&nbsp; <strong>Assistant:</strong> ${assistant.name}` : ''}
                </div>
              </div>
            </div>
            <div class="team-pills">
              <div class="team-pill"><strong>${teamParticipants.length}</strong> Total Delegates</div>
              <div class="team-pill" style="color: #065f46; border-color: #a7f3d0;"><strong>${subParts.length}</strong> Sub Zone</div>
              <div class="team-pill" style="color: #3730a3; border-color: #c7d2fe;"><strong>${highParts.length}</strong> High Zone</div>
              <div class="team-pill" style="color: #9a3412; border-color: #fed7aa;"><strong>${gParts.length}</strong> G-Zone</div>
              <div class="team-pill"><strong>${uniqueRegItems.size}</strong> Items Registered</div>
            </div>
          </div>
          ${renderZoneMatrix('Sub Zone', 'zone-strip-sub', subItems, subParts, false)}
          ${renderZoneMatrix('High Zone', 'zone-strip-high', highItems, highParts, false)}
          ${renderZoneMatrix('G-Zone', 'zone-strip-gzone', gItems, gParts, true)}
        </div>
      `;
    });

    const title = teamFilterId ? `Team Checklist Matrix - ${getTeamName(teamFilterId)}` : 'Teams Checklist Matrix (Sub, High & G Zones)';
    setReportContent({ title, content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateStandingRewardsReport = () => {
    if (!state) return;

    const rewardsCfg = state.settings.standingRewards;
    const singleCfg = rewardsCfg?.single || { first: 0, second: 0, third: 0 };
    const groupCfg = rewardsCfg?.group || { first: 0, second: 0, third: 0 };
    const noRewardsConfigured =
      singleCfg.first === 0 && singleCfg.second === 0 && singleCfg.third === 0 &&
      groupCfg.first === 0 && groupCfg.second === 0 && groupCfg.third === 0;

    const formatINR = (val: number) => {
      const rounded = Math.round((val + Number.EPSILON) * 100) / 100;
      return rounded % 1 === 0
        ? rounded.toLocaleString('en-IN')
        : rounded.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    interface RewardEntry {
      itemName: string;
      itemType: ItemType;
      memberCount: number;
      earned: number;
    }

    interface ParticipantStandingRow {
      id: string;
      name: string;
      chest: string;
      team: string;
      category: string;
      first: RewardEntry[];
      second: RewardEntry[];
      third: RewardEntry[];
      totalEarnings: number;
    }

    const participantMap = new Map<string, ParticipantStandingRow>();
    const ensureRow = (p: any) => {
      let row = participantMap.get(p.id);
      if (!row) {
        row = {
          id: p.id,
          name: p.name,
          chest: p.chestNumber,
          team: getTeamName(p.teamId),
          category: getCategoryName(p.categoryId),
          first: [],
          second: [],
          third: [],
          totalEarnings: 0
        };
        participantMap.set(p.id, row);
      }
      return row;
    };

    const singleWinsCount = [0, 0, 0];
    const groupWinsCount = [0, 0, 0];
    const processedGroups = new Set<string>();

    filteredResults.forEach(res => {
      const item = (state.items || []).find(i => i.id === res.itemId);
      if (!item) return;
      const isSingle = item.type === ItemType.SINGLE;

      (res.winners || []).forEach(w => {
        if (!w.position || w.position < 1 || w.position > 3) return;
        const posIdx = w.position - 1;

        if (isSingle) {
          const p = (state.participants || []).find(part => part.id === w.participantId);
          if (!p) return;
          if ((globalFilters?.teamId || []).length > 0 && !(globalFilters?.teamId || []).includes(p.teamId)) return;

          const rewardAmt = w.position === 1 ? singleCfg.first : w.position === 2 ? singleCfg.second : singleCfg.third;
          singleWinsCount[posIdx]++;
          const row = ensureRow(p);
          const entry: RewardEntry = { itemName: item.name, itemType: ItemType.SINGLE, memberCount: 1, earned: rewardAmt };
          if (w.position === 1) row.first.push(entry);
          else if (w.position === 2) row.second.push(entry);
          else if (w.position === 3) row.third.push(entry);
          row.totalEarnings += rewardAmt;
        } else {
          const rep = (state.participants || []).find(part => part.id === w.participantId);
          if (!rep) return;
          if ((globalFilters?.teamId || []).length > 0 && !(globalFilters?.teamId || []).includes(rep.teamId)) return;

          const grpNum = rep.itemGroups?.[item.id] || 1;
          const grpKey = `${res.itemId}_${w.position}_${rep.teamId}_${grpNum}`;
          if (processedGroups.has(grpKey)) return;
          processedGroups.add(grpKey);

          const members = (state.participants || []).filter(m =>
            m.teamId === rep.teamId &&
            (m.itemIds || []).includes(item.id) &&
            (m.itemGroups?.[item.id] || 1) === grpNum
          );
          const actualMembers = members.length > 0 ? members : [rep];
          const memberCount = actualMembers.length;
          const groupTotalPool = w.position === 1 ? groupCfg.first : w.position === 2 ? groupCfg.second : groupCfg.third;
          const splitAmt = memberCount > 0 ? groupTotalPool / memberCount : groupTotalPool;

          groupWinsCount[posIdx]++;
          actualMembers.forEach(m => {
            const row = ensureRow(m);
            const entry: RewardEntry = { itemName: item.name, itemType: ItemType.GROUP, memberCount, earned: splitAmt };
            if (w.position === 1) row.first.push(entry);
            else if (w.position === 2) row.second.push(entry);
            else if (w.position === 3) row.third.push(entry);
            row.totalEarnings += splitAmt;
          });
        }
      });
    });

    const sortedRows = Array.from(participantMap.values()).sort((a, b) => b.totalEarnings - a.totalEarnings || a.name.localeCompare(b.name));
    const grandTotal = sortedRows.reduce((sum, r) => sum + r.totalEarnings, 0);

    let html = `${getStyles()}
      .reward-summary { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; }
      .rw-block { border-radius: 14px; border: 1.5px solid #E2E8F0; overflow: hidden; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
      .rw-block-header { padding: 10px 16px; font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.12em; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; }
      .rw-tiers { display: grid; grid-template-columns: repeat(3, 1fr); }
      .rw-tier { padding: 12px 10px; text-align: center; border-right: 1px solid #F1F5F9; }
      .rw-tier:last-child { border-right: none; }
      .rw-tier .rt-label { font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B; display: block; margin-bottom: 3px; }
      .rw-tier .rt-val { font-size: 16px; font-weight: 900; font-family: monospace; }
      .rw-tier .rt-sub { font-size: 9px; font-weight: 700; color: #94A3B8; margin-top: 2px; }
      .grand-box { margin-bottom: 24px; border-radius: 14px; background: linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%); border: 1.5px solid #86EFAC; padding: 16px 24px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 4px rgba(0,0,0,0.02); }
      .grand-label { font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.15em; color: #15803D; }
      .grand-val { font-size: 26px; font-weight: 900; color: #15803D; font-family: monospace; }
      .standing-rewards-table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1.5px solid #E2E8F0; border-radius: 14px; overflow: hidden; margin-bottom: 2rem; background: #ffffff; box-shadow: 0 2px 5px rgba(0,0,0,0.03); table-layout: fixed; }
      .standing-rewards-table thead th { background: #F8FAFC !important; color: #1E293B !important; font-weight: 800; border-bottom: 2px solid #CBD5E1; border-right: 1px solid #E2E8F0; padding: 12px 14px; vertical-align: top; }
      .standing-rewards-table thead th:last-child { border-right: none; }
      .standing-rewards-table tbody tr { border-bottom: 1px solid #E2E8F0; }
      .standing-rewards-table tbody tr:nth-child(even) { background-color: #FAFAFA !important; }
      .standing-rewards-table tbody td { border-bottom: 1px solid #E2E8F0; border-right: 1px solid #E2E8F0; padding: 14px 14px; vertical-align: top; }
      .standing-rewards-table tbody td:last-child { border-right: none; }
      .th-title { font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; }
      .th-sub { font-size: 8.5px; font-weight: 600; color: #64748B; margin-top: 4px; text-transform: none; line-height: 1.3; }
      .participant-info { display: flex; flex-direction: column; gap: 3px; }
      .participant-name { font-weight: 900; font-size: 13px; color: #0F172A; line-height: 1.3; }
      .participant-meta { font-size: 10px; color: #475569; font-weight: 700; display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .participant-chest { color: #0284C7; font-weight: 800; font-family: monospace; background: #E0F2FE; padding: 1px 5px; border-radius: 4px; }
      .participant-team { color: #334155; }
      .participant-cat { font-size: 9px; color: #94A3B8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
      .reward-item-list { display: flex; flex-direction: column; gap: 8px; }
      .reward-item-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding-bottom: 6px; border-bottom: 1px dashed #E2E8F0; }
      .reward-item-row:last-of-type { border-bottom: none; padding-bottom: 2px; }
      .item-si { font-weight: 900; color: #64748B; font-size: 11px; min-width: 18px; flex-shrink: 0; padding-top: 1px; font-family: monospace; }
      .item-content { flex: 1; min-width: 0; }
      .item-name { font-weight: 800; color: #1E293B; font-size: 11px; line-height: 1.35; word-break: break-word; }
      .item-tag-row { margin-top: 3px; display: flex; gap: 4px; align-items: center; }
      .group-tag { display: inline-flex; align-items: center; font-size: 8.5px; font-weight: 800; color: #6D28D9; background: #F5F3FF; border: 1px solid #DDD6FE; padding: 1px 6px; border-radius: 4px; letter-spacing: 0.02em; white-space: nowrap; }
      .single-tag { display: inline-flex; align-items: center; font-size: 8.5px; font-weight: 800; color: #0284C7; background: #F0F9FF; border: 1px solid #BAE6FD; padding: 1px 6px; border-radius: 4px; letter-spacing: 0.02em; white-space: nowrap; }
      .item-amount { font-weight: 900; font-family: monospace; font-size: 11px; color: #15803D; flex-shrink: 0; text-align: right; white-space: nowrap; padding-top: 1px; }
      .standing-cell-subtotal { display: flex; justify-content: space-between; align-items: center; border-top: 2px solid #CBD5E1; margin-top: 4px; padding: 5px 8px; background: #F8FAFC; border-radius: 6px; border: 1px solid #E2E8F0; }
      .subtotal-label { font-size: 9.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; color: #334155; }
      .subtotal-amt { font-size: 12px; font-weight: 900; font-family: monospace; color: #0F172A; }
      .earn-cell-box { display: inline-flex; flex-direction: column; align-items: flex-end; justify-content: center; background: #F0FDF4; border: 1.5px solid #86EFAC; border-radius: 8px; padding: 8px 12px; min-width: 85px; }
      .earn-cell-box .earn-label { font-size: 8px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #15803D; }
      .earn-cell-box .earn-val { font-size: 16px; font-weight: 900; color: #15803D; font-family: monospace; margin-top: 1px; }
      .empty-cell { text-align: center; color: #CBD5E1; font-size: 18px; font-weight: 800; padding: 12px 0; }
    ${getWatermarkHTML()}${getBrandingHeaderHTML('Standing Rewards Report')}`;

    if (noRewardsConfigured) {
      html += '<p style="text-align:center;padding:40px;opacity:0.5;">No reward amounts configured. Please set reward sums in <strong>Codes &amp; Grades → Item Point Overrides → Standing Rewards Registry</strong>.</p>';
      setReportContent({ title: 'Standing Rewards Report', content: html, isSearchable: false, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
      return;
    }

    const renderTierBlock = (title: string, subtitle: string, cfg: { first: number; second: number; third: number }, color: string, bg: string, counts: number[]) => `
      <div class="rw-block">
        <div class="rw-block-header" style="background:${bg};color:${color};">
          <span>${title}</span>
          <span style="font-size:8px;font-weight:700;opacity:0.85;letter-spacing:normal;">${subtitle}</span>
        </div>
        <div class="rw-tiers">
          <div class="rw-tier">
            <span class="rt-label">1st Standing</span>
            <div class="rt-val" style="color:${color};">₹${formatINR(cfg.first)}</div>
            <div class="rt-sub">${counts[0]} win${counts[0] !== 1 ? 's' : ''}</div>
          </div>
          <div class="rw-tier">
            <span class="rt-label">2nd Standing</span>
            <div class="rt-val" style="color:${color};">₹${formatINR(cfg.second)}</div>
            <div class="rt-sub">${counts[1]} win${counts[1] !== 1 ? 's' : ''}</div>
          </div>
          <div class="rw-tier">
            <span class="rt-label">3rd Standing</span>
            <div class="rt-val" style="color:${color};">₹${formatINR(cfg.third)}</div>
            <div class="rt-sub">${counts[2]} win${counts[2] !== 1 ? 's' : ''}</div>
          </div>
        </div>
      </div>
    `;

    html += `<div class="reward-summary">
      ${renderTierBlock('Single Items', 'Full prize per winner', singleCfg, '#1d4ed8', '#eff6ff', singleWinsCount)}
      ${renderTierBlock('Group Items', 'Total sum divided equally by members', groupCfg, '#6d28d9', '#f5f3ff', groupWinsCount)}
    </div>`;

    html += `<div class="grand-box">
      <span class="grand-label">Grand Total Distributed</span>
      <span class="grand-val">₹${formatINR(grandTotal)}</span>
    </div>`;

    if (sortedRows.length === 0) {
      html += '<p style="text-align:center;padding:40px;opacity:0.5;">No declared results with prize positions found.</p>';
    } else {
      const renderEntriesCell = (entries: RewardEntry[]) => {
        if (!entries || entries.length === 0) return '<div class="empty-cell">—</div>';
        const subtotal = entries.reduce((sum, e) => sum + e.earned, 0);
        return `
          <div class="reward-item-list">
            ${entries.map((e, i) => `
              <div class="reward-item-row">
                <span class="item-si">${i + 1}.</span>
                <div class="item-content">
                  <div class="item-name">${e.itemName}</div>
                  <div class="item-tag-row">
                    ${e.itemType === ItemType.GROUP
                      ? `<span class="group-tag">Group &bull; ${e.memberCount} members (₹${formatINR(e.earned)} ea)</span>`
                      : '<span class="single-tag">Single</span>'}
                  </div>
                </div>
                <div class="item-amount">+₹${formatINR(e.earned)}</div>
              </div>
            `).join('')}
            <div class="standing-cell-subtotal">
              <span class="subtotal-label">Subtotal</span>
              <span class="subtotal-amt">₹${formatINR(subtotal)}</span>
            </div>
          </div>
        `;
      };

      html += `
        <h3 style="margin-bottom:12px;">Participant Earnings Breakdown</h3>
        <table class="standing-rewards-table">
          <thead>
            <tr>
              <th style="width: 4%; text-align: center; vertical-align: middle;">#</th>
              <th style="width: 22%;">Participant</th>
              <th style="width: 22%;">
                <div class="th-title" style="color: #B45309;">1st Standing</div>
                <div class="th-sub">Single: ₹${formatINR(singleCfg.first)} &bull; Group: ₹${formatINR(groupCfg.first)}</div>
              </th>
              <th style="width: 22%;">
                <div class="th-title" style="color: #475569;">2nd Standing</div>
                <div class="th-sub">Single: ₹${formatINR(singleCfg.second)} &bull; Group: ₹${formatINR(groupCfg.second)}</div>
              </th>
              <th style="width: 19%;">
                <div class="th-title" style="color: #C2410C;">3rd Standing</div>
                <div class="th-sub">Single: ₹${formatINR(singleCfg.third)} &bull; Group: ₹${formatINR(groupCfg.third)}</div>
              </th>
              <th style="width: 11%; text-align: right; vertical-align: middle;">Total Earned</th>
            </tr>
          </thead>
          <tbody>
            ${sortedRows.map((row, idx) => `
              <tr>
                <td style="text-align: center; vertical-align: middle; font-weight: 900; font-size: 12px; color: #64748B; font-family: monospace;">${idx + 1}</td>
                <td>
                  <div class="participant-info">
                    <div class="participant-name">${row.name}</div>
                    <div class="participant-meta">
                      <span class="participant-chest">#${row.chest}</span>
                      <span class="participant-team">${row.team}</span>
                    </div>
                    <div class="participant-cat">${row.category}</div>
                  </div>
                </td>
                <td>${renderEntriesCell(row.first)}</td>
                <td>${renderEntriesCell(row.second)}</td>
                <td>${renderEntriesCell(row.third)}</td>
                <td style="text-align: right; vertical-align: middle;">
                  <div class="earn-cell-box">
                    <div class="earn-label">TOTAL</div>
                    <div class="earn-val">₹${formatINR(row.totalEarnings)}</div>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="background: #F0FDF4;">
              <td colspan="5" style="text-align: right; padding: 14px 18px; font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #15803D; border-top: 2px solid #86EFAC;">
                Grand Total Distributed
              </td>
              <td style="text-align: right; font-size: 18px; font-weight: 900; color: #15803D; font-family: monospace; padding: 14px 18px; border-top: 2px solid #86EFAC;">
                ₹${formatINR(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    setReportContent({ title: 'Standing Rewards Report', content: html, isSearchable: true, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  const generateTemplate = () => {
    if (!state) return;
    const watermarkHtml = getWatermarkHTML();
    const headerHtml = getBrandingHeaderHTML('Writing Template');
    const html = ` <div style="height: 1000px; padding: 50px; position: relative; background-image: linear-gradient(#e5e7eb 1px, transparent 1px); background-size: 100% 1.5rem;"> ${watermarkHtml} ${headerHtml} </div> `;
    setReportContent({ title: 'Writing Template', content: html, isSearchable: false, hideHeader: !showPrintHeader, hideFooter: !showPrintFooter });
  };

  if (!state) return <div>Loading...</div>;

  const SettingsModal = () => ReactDOM.createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setIsSettingsOpen(false)}>
      <div className="bg-white dark:bg-[#121412] w-full max-w-md rounded-[2.5rem] shadow-2xl border border-zinc-200 dark:border-white/10 flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-6 border-b border-zinc-100 dark:border-white/5 flex justify-between items-center bg-zinc-50/50 dark:bg-white/[0.01]">
          <div>
            <h3 className="text-xl font-black font-serif uppercase tracking-tighter text-amazio-primary dark:text-rose-500">Configure Layout</h3>
            <p className="text-[10px] font-black uppercase text-zinc-400 mt-1 tracking-widest">Global Print Settings</p>
          </div>
          <button onClick={() => setIsSettingsOpen(false)} className="p-2 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-xl transition-colors text-zinc-400"><X size={24} /></button>
        </div>
        <div className="p-8 space-y-6">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <Stamp size={18} className="text-indigo-500" />
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Show Watermark</span>
            </div>
            <button onClick={() => setShowWatermark(!showWatermark)} className={`relative w-10 h-5 rounded-full transition-colors ${showWatermark ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${showWatermark ? 'left-6' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <AlignJustify size={18} className="text-indigo-500" />
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Use Pagination</span>
            </div>
            <button onClick={() => setIsPaginated(!isPaginated)} className={`relative w-10 h-5 rounded-full transition-colors ${isPaginated ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${isPaginated ? 'left-6' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <Layers size={18} className="text-indigo-500" />
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Include Header</span>
            </div>
            <button onClick={() => setShowPrintHeader(!showPrintHeader)} className={`relative w-10 h-5 rounded-full transition-colors ${showPrintHeader ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${showPrintHeader ? 'left-6' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <Square size={18} className="text-indigo-500" />
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Include Footer</span>
            </div>
            <button onClick={() => setShowPrintFooter(!showPrintFooter)} className={`relative w-10 h-5 rounded-full transition-colors ${showPrintFooter ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${showPrintFooter ? 'left-6' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800">
            <div className="flex items-center gap-3">
              <CheckSquare size={18} className="text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-300">Registry Marks</span>
            </div>
            <button onClick={() => setShowEnrollmentMarks(!showEnrollmentMarks)} className={`relative w-10 h-5 rounded-full transition-colors ${showEnrollmentMarks ? 'bg-indigo-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}>
              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${showEnrollmentMarks ? 'left-6' : 'left-1'}`}></div>
            </button>
          </div>
        </div>
        <div className="p-6 border-t border-zinc-100 dark:border-white/5 bg-zinc-50/50 dark:bg-white/[0.01]">
          <button onClick={() => setIsSettingsOpen(false)} className="w-full py-4 bg-amazio-primary text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all">Apply Changes</button>
        </div>
      </div>
    </div>,
    document.body
  );

  if (!hasActionPermission('export')) {
    return (
      <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-center max-w-xl mx-auto my-8">
        <h3 className="text-lg font-bold text-rose-700 dark:text-rose-300">Report Export Restricted</h3>
        <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">Admin governance has disabled export & report generation permissions for your manager account.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">Reports Dashboard</h2>
          <p className="text-sm text-[#6B645E] dark:text-zinc-400 mt-1">Generate printable rosters, score sheets, badges, and official result summaries.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-800 rounded-full text-xs font-medium text-[#292524] dark:text-zinc-300 hover:bg-[#FAF6F2] transition-all shadow-xs group"
          >
            <Settings2 size={15} className="group-hover:rotate-90 transition-transform duration-500" />
            <span className="hidden sm:inline">Configure Layout</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card title="Teams & Participants" action={<button onClick={() => generateTeamsAndParticipantsReport(isPaginated)} className="text-indigo-600 hover:text-indigo-800" title="Generate Teams & Participants Directory"><Users size={20} /></button>}>
          {filteredTeams.length > 0 && <CountBadge count={filteredTeams.length} label="Teams" />}
          <div className="text-center p-4">
            <Users className="h-12 w-12 mx-auto text-blue-600 dark:text-blue-400 mb-2" />
            <p className="text-sm text-zinc-500">Roster of all teams with enrolled participants and item details.</p>
          </div>
        </Card>

        <Card title="Prize Holders" action={<button onClick={generatePrizeWinnersReport} className="text-indigo-600 hover:text-indigo-800"><Printer size={20} /></button>}>
          <div className="text-center p-4">
            <Crown className="h-12 w-12 mx-auto text-yellow-600 mb-2" />
            <p className="text-sm text-zinc-500">Comprehensive list of winners by items and points.</p>
          </div>
        </Card>

        <Card title="Standing Rewards" action={<button onClick={generateStandingRewardsReport} className="text-amber-600 hover:text-amber-800 transition-colors" title="Generate Standing Rewards Report"><Sparkles size={20} /></button>}>
          <div className="p-4 flex flex-col justify-between h-full">
            <div className="text-center mb-3">
              <div className="relative inline-block">
                <Sparkles className="h-12 w-12 mx-auto text-amber-500 mb-2" />
              </div>
              <p className="text-sm text-zinc-500">Cash reward earnings per participant based on 1st, 2nd &amp; 3rd standing payouts configured in the registry.</p>
            </div>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex flex-col gap-1.5 items-center">
              {state?.settings.standingRewards ? (
                <div className="w-full space-y-1.5 text-[10px] font-black uppercase tracking-wider">
                  <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/30">
                    <span className="text-sky-600 dark:text-sky-400">Single</span>
                    <span className="text-amber-600">🥇 ₹{(state.settings.standingRewards.single?.first || 0).toLocaleString('en-IN')}</span>
                    <span className="text-slate-400">🥈 ₹{(state.settings.standingRewards.single?.second || 0).toLocaleString('en-IN')}</span>
                    <span className="text-orange-500">🥉 ₹{(state.settings.standingRewards.single?.third || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30">
                    <span className="text-purple-600 dark:text-purple-400">Group (Split)</span>
                    <span className="text-amber-600">🥇 ₹{(state.settings.standingRewards.group?.first || 0).toLocaleString('en-IN')}</span>
                    <span className="text-slate-400">🥈 ₹{(state.settings.standingRewards.group?.second || 0).toLocaleString('en-IN')}</span>
                    <span className="text-orange-500">🥉 ₹{(state.settings.standingRewards.group?.third || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ) : (
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">No rewards configured yet</span>
              )}
              <button
                onClick={generateStandingRewardsReport}
                className="w-full py-2 px-3 text-xs font-black uppercase tracking-wider rounded-xl bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-sm flex items-center justify-center gap-1.5 mt-1"
              >
                <Sparkles size={14} />
                <span>Generate Report</span>
              </button>
            </div>
          </div>
        </Card>

        <Card title="Updated Points" action={<button onClick={() => generateUpdatedPointsReport()} className="text-indigo-600 hover:text-indigo-800 transition-colors" title="Generate Updated Points Report"><Award size={20} /></button>}>
          {updatedResults.length > 0 && <CountBadge count={updatedResults.length} label="Items" />}
          <div className="p-4 flex flex-col justify-between h-full">
            <div className="text-center mb-3">
              <Award className="h-12 w-12 mx-auto text-indigo-600 dark:text-indigo-400 mb-2" />
              <p className="text-sm text-zinc-500">Live points report with code letters, participant names, teams, grades, and first three standings points.</p>
            </div>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex flex-wrap items-center justify-center gap-1.5">
              <button
                onClick={() => generateUpdatedPointsReport()}
                className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-all active:scale-95 cursor-pointer"
                title="Generate updated points report for all teams"
              >
                All Teams
              </button>
              {filteredTeams.map(team => (
                <button
                  key={team.id}
                  onClick={() => generateUpdatedPointsReport(team.id)}
                  className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 truncate max-w-[100px] transition-all active:scale-95 cursor-pointer"
                  title={`Generate updated points report specifically for ${team.name}`}
                >
                  {team.name}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Declared Results" action={<button onClick={() => generateResultsReport()} className="text-rose-600 hover:text-rose-800 transition-colors" title="Generate Declared Results Report"><Trophy size={20} /></button>}>
          {filteredResults.length > 0 && <CountBadge count={filteredResults.length} label="Items" />}
          <div className="p-4 flex flex-col justify-between h-full">
            <div className="text-center mb-3">
              <Trophy className="h-12 w-12 mx-auto text-rose-500 dark:text-rose-400 mb-2" />
              <p className="text-sm text-zinc-500">Official declared results with team points standing after 10, 20, 35, 50, 60, 80, 90, and total items declaration.</p>
            </div>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex flex-col gap-2">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <button
                  onClick={() => generateResultsReport()}
                  className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-all active:scale-95 cursor-pointer"
                  title="Generate complete declared report with all milestone standings"
                >
                  Full Report
                </button>
                <button
                  onClick={() => generateResultsReport('matrix')}
                  className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-all active:scale-95 cursor-pointer"
                  title="View Milestones Points Progression Matrix"
                >
                  Milestones Matrix
                </button>
              </div>
              <div className="flex items-center justify-center gap-1 flex-wrap text-[10px] pt-1">
                <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider mr-1">Points at:</span>
                {[10, 20, 35, 50, 60, 80, 90].map(m => {
                  const reached = filteredResults.length >= m;
                  return (
                    <button
                      key={m}
                      disabled={!reached}
                      onClick={() => generateResultsReport(m)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all active:scale-95 ${reached ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 cursor-pointer' : 'bg-zinc-50 text-zinc-300 dark:bg-zinc-900/50 dark:text-zinc-600 border border-zinc-200/50 dark:border-zinc-800/50 cursor-not-allowed opacity-60'}`}
                      title={reached ? `View team points standing after ${m} declared items` : `Milestone ${m} not reached yet (${filteredResults.length}/${m} declared)`}
                    >
                      {m}
                    </button>
                  );
                })}
                <button
                  onClick={() => generateResultsReport('total')}
                  className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200 border border-rose-300 dark:border-rose-700 hover:bg-rose-200 transition-all active:scale-95 cursor-pointer"
                  title="View team points standing after total items declaration"
                >
                  Total
                </button>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Participants" action={<button onClick={() => generateParticipantProfiles(isPaginated)} className="text-indigo-600 hover:text-indigo-800"><Printer size={20} /></button>}>
          {filteredParticipants.length > 0 && <CountBadge count={filteredParticipants.length} />}
          <div className="text-center p-4">
            <FileText className="h-12 w-12 mx-auto text-indigo-400 mb-2" />
            <p className="text-sm text-zinc-500">Generate profiles for participants.</p>
          </div>
        </Card>

        <Card title="ID Cards" action={<button onClick={generateIDCards} className="text-indigo-600 hover:text-indigo-800"><UserSquare2 size={20} /></button>}>
          {filteredParticipants.length > 0 && <CountBadge count={filteredParticipants.length} />}
          <div className="text-center p-4">
            <UserSquare2 className="h-12 w-12 mx-auto text-purple-400 mb-2" />
            <p className="text-sm text-zinc-500">Printable ID cards for all participants.</p>
          </div>
        </Card>

        <Card title="Chest Card QR Badges" action={<button onClick={() => setIsQrStudioOpen(true)} className="text-emerald-600 hover:text-emerald-800 transition-colors" title="Open Chest Card QR Code Generator & Downloader"><QrCode size={20} /></button>}>
          {filteredParticipants.length > 0 && <CountBadge count={filteredParticipants.length} label="Passes" />}
          <div className="p-4 flex flex-col justify-between h-full">
            <div className="text-center mb-3">
              <div className="relative inline-block">
                <QrCode className="h-12 w-12 mx-auto text-emerald-600 dark:text-emerald-400 mb-2" />
                <span className="absolute -top-1 -right-2 px-1.5 py-0.5 rounded-full bg-emerald-500 text-[9px] font-black text-white">JPG</span>
              </div>
              <p className="text-sm text-zinc-500">Back-side chest cards with live portal QR codes. Download as JPG or bulk ZIP.</p>
            </div>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex items-center justify-center">
              <button
                onClick={() => setIsQrStudioOpen(true)}
                className="w-full py-2 px-3 text-xs font-black uppercase tracking-wider rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm flex items-center justify-center gap-1.5"
              >
                <QrCode size={14} />
                <span>Launch QR Studio</span>
              </button>
            </div>
          </div>
        </Card>

        <Card title="Reporting List" action={<button onClick={generateItemsChecklist} className="text-indigo-600 hover:text-indigo-800"><CheckSquare size={20} /></button>}>
          {filteredItems.length > 0 && <CountBadge count={filteredItems.length} />}
          <div className="text-center p-4">
            <Layers className="h-12 w-12 mx-auto text-emerald-400 mb-2" />
            <p className="text-sm text-zinc-500">Checklists by single or group registry.</p>
          </div>
        </Card>

        <Card title="Valuation Sheet" action={<button onClick={generateValuationSheet} className="text-indigo-600 hover:text-indigo-800"><FileCheck size={20} /></button>}>
          {filteredItems.length > 0 && <CountBadge count={filteredItems.length} />}
          <div className="text-center p-4">
            <FileCheck className="h-12 w-12 mx-auto text-amber-500 mb-2" />
            <p className="text-sm text-zinc-500">Anonymous scoring sheets for judges.</p>
          </div>
        </Card>

        <Card title="Checklist Matrix" action={<button onClick={generateChecklistMatrix} className="text-indigo-600 hover:text-indigo-800"><Grid3X3 size={20} /></button>}>
          {filteredItems.length > 0 && <CountBadge count={filteredItems.length} />}
          <div className="text-center p-4">
            <Grid3X3 className="h-12 w-12 mx-auto text-teal-400 mb-2" />
            <p className="text-sm text-zinc-500">Cross-reference grid.</p>
          </div>
        </Card>

        <Card title="Team Checklist Matrix" action={<button onClick={() => generateTeamChecklistMatrix()} className="text-indigo-600 hover:text-indigo-800 transition-colors" title="Generate Team Checklist Matrix (Sub, High & G Zones)"><CheckSquare size={20} /></button>}>
          {filteredTeams.length > 0 && <CountBadge count={filteredTeams.length} label="Teams" />}
          <div className="p-4 flex flex-col justify-between h-full">
            <div className="text-center mb-3">
              <CheckSquare className="h-12 w-12 mx-auto text-emerald-500 dark:text-emerald-400 mb-2" />
              <p className="text-sm text-zinc-500">Separate checklist matrix for each team across Sub, High &amp; G Zones.</p>
            </div>
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/60 flex flex-wrap items-center justify-center gap-1.5">
              <button
                onClick={() => generateTeamChecklistMatrix()}
                className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-all active:scale-95 cursor-pointer"
                title="Generate checklist matrix for all teams separated"
              >
                All Teams
              </button>
              {filteredTeams.map(team => (
                <button
                  key={team.id}
                  onClick={() => generateTeamChecklistMatrix(team.id)}
                  className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 truncate max-w-[100px] transition-all active:scale-95 cursor-pointer"
                  title={`Generate checklist matrix specifically for ${team.name}`}
                >
                  {team.name}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Writing Template" action={<button onClick={() => generateTemplate()} className="text-indigo-600 hover:text-indigo-800"><File size={20} /></button>}>
          <div className="text-center p-4">
            <File className="h-12 w-12 mx-auto text-slate-400 mb-2" />
            <p className="text-sm text-zinc-500">Blank or lined pages with event watermark.</p>
          </div>
        </Card>

        <Card title="Program Manual" action={<button onClick={generateProgramManual} className="text-indigo-600 hover:text-indigo-800"><Book size={20} /></button>}>
          {filteredItems.length > 0 && <CountBadge count={filteredItems.length} />}
          <div className="text-center p-4">
            <Book className="h-12 w-12 mx-auto text-orange-400 mb-2" />
            <p className="text-sm text-zinc-500">Handbook with rules and details.</p>
          </div>
        </Card>

        <Card title="Schedule" action={<button onClick={generateScheduleReport} className="text-indigo-600 hover:text-indigo-800"><Calendar size={20} /></button>}>
          {filteredSchedule.length > 0 && <CountBadge count={filteredSchedule.length} />}
          <div className="text-center p-4">
            <Calendar className="h-12 w-12 mx-auto text-amber-400 mb-2" />
            <p className="text-sm text-zinc-500">Detailed event schedule and timeline.</p>
          </div>
        </Card>
      </div>

      {isSettingsOpen && <SettingsModal />}

      {isQrStudioOpen && (
        <ChestQRBadgeModal
          isOpen={isQrStudioOpen}
          onClose={() => setIsQrStudioOpen(false)}
          onOpenPortal={(chest) => {
            setIsQrStudioOpen(false);
            window.location.hash = `#participant?chest=${encodeURIComponent(chest)}`;
          }}
        />
      )}

      <ReportViewer
        isOpen={!!reportContent}
        onClose={() => setReportContent(null)}
        title={reportContent?.title || ''}
        content={reportContent?.content || ''}
        isSearchable={reportContent?.isSearchable}
        hideHeader={reportContent?.hideHeader}
        hideFooter={reportContent?.hideFooter}
      />
    </div>
  );
};

export default ReportsPage;
