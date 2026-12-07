import React, { useState, useMemo, useEffect } from 'react';
import { useFirebase } from '../hooks/useFirebase';
import { Participant } from '../types';
import QRCode from 'qrcode';
import JSZip from 'jszip';
import {
  QrCode, X, Search, CheckSquare, Square, Printer, Loader2, Download,
  AlertCircle, Eye, ExternalLink
} from 'lucide-react';

interface ChestQRBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPortal?: (chestNumber: string) => void;
}

const ChestQRBadgeModal: React.FC<ChestQRBadgeModalProps> = ({ isOpen, onClose, onOpenPortal }) => {
  const { state } = useFirebase();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('ALL');
  const [selectedCategoryId, setSelectedCategoryId] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cardTheme, setCardTheme] = useState<'light' | 'emerald' | 'dark'>('light');
  const [footerHint] = useState('Scan with any phone camera to view live schedule, progress & results');
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number; stage: string } | null>(null);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [_isGeneratingQRs, setIsGeneratingQRs] = useState(false);
  const [previewParticipant, setPreviewParticipant] = useState<Participant | null>(null);

  const participants = state?.participants || [];
  const teams = state?.teams || [];
  const categories = state?.categories || [];
  const items = state?.items || [];
  const settings = state?.settings;

  const filteredParticipants = useMemo(() => {
    return participants
      .filter((p) => {
        const matchesSearch =
          searchTerm === '' ||
          (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (p.chestNumber || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesTeam = selectedTeamId === 'ALL' || p.teamId === selectedTeamId;
        const matchesCat = selectedCategoryId === 'ALL' || p.categoryId === selectedCategoryId;
        return matchesSearch && matchesTeam && matchesCat;
      })
      .sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
  }, [participants, searchTerm, selectedTeamId, selectedCategoryId]);

  useEffect(() => {
    setSelectedIds(filteredParticipants.map((p) => p.id));
  }, [filteredParticipants.length, selectedTeamId, selectedCategoryId]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    (async () => {
      setIsGeneratingQRs(true);
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const nextMap: Record<string, string> = { ...qrDataUrls };
      for (const p of filteredParticipants.slice(0, 80)) {
        if (!nextMap[p.id]) {
          const targetUrl = `${baseUrl}#participant?chest=${encodeURIComponent(p.chestNumber)}`;
          try {
            const url = await QRCode.toDataURL(targetUrl, {
              width: 600,
              margin: 1,
              color: { dark: '#000000', light: '#ffffff' },
              errorCorrectionLevel: 'M',
            });
            nextMap[p.id] = url;
          } catch (err) {
            console.error('Failed to generate QR for chest', p.chestNumber, err);
          }
        }
      }
      if (active) {
        setQrDataUrls(nextMap);
        setIsGeneratingQRs(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen, filteredParticipants]);

  if (!isOpen) return null;

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredParticipants.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredParticipants.map((p) => p.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const drawRoundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const renderCardCanvas = async (p: Participant): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas');
    const W = 1200;
    const H = 1600;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D canvas context');

    const palette =
      cardTheme === 'emerald'
        ? {
            bgGradient: ['#0A1D18', '#0F2922', '#06130F'],
            headerBg: '#059669',
            headerText: '#FFFFFF',
            cardBorder: '#10B981',
            chestBoxBg: '#10B981',
            chestBoxText: '#06130F',
            textColor: '#FFFFFF',
            subTextColor: '#A7F3D0',
            qrBg: '#FFFFFF',
            accent: '#34D399',
            footerBg: '#06130F',
          }
        : cardTheme === 'dark'
        ? {
            bgGradient: ['#09090B', '#18181B', '#09090B'],
            headerBg: '#27272A',
            headerText: '#FFFFFF',
            cardBorder: '#3F3F46',
            chestBoxBg: '#E4E4E7',
            chestBoxText: '#09090B',
            textColor: '#FFFFFF',
            subTextColor: '#A1A1AA',
            qrBg: '#FFFFFF',
            accent: '#10B981',
            footerBg: '#09090B',
          }
        : {
            bgGradient: ['#FFFFFF', '#F9FAFB', '#F3F4F6'],
            headerBg: '#065F46',
            headerText: '#FFFFFF',
            cardBorder: '#059669',
            chestBoxBg: '#047857',
            chestBoxText: '#FFFFFF',
            textColor: '#111827',
            subTextColor: '#4B5563',
            qrBg: '#FFFFFF',
            accent: '#059669',
            footerBg: '#F3F4F6',
          };

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, palette.bgGradient[0]);
    grad.addColorStop(0.5, palette.bgGradient[1]);
    grad.addColorStop(1, palette.bgGradient[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.lineWidth = 14;
    ctx.strokeStyle = palette.cardBorder;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.accent;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(40, 40, W - 80, 190);

    ctx.fillStyle = palette.headerText;
    ctx.textAlign = 'center';
    ctx.font = 'bold 50px sans-serif';
    const heading = (settings?.heading || 'AMAZIO KNOWLEDGE FEST 2026').toUpperCase();
    ctx.fillText(heading, W / 2, 115);

    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = cardTheme === 'light' ? '#D1FAE5' : palette.subTextColor;
    const orgTeam = (settings?.organizingTeam || 'Official Literature & Art Fest').toUpperCase();
    ctx.fillText(orgTeam, W / 2, 160);

    ctx.font = '900 18px sans-serif';
    ctx.fillStyle = cardTheme === 'light' ? '#A7F3D0' : palette.accent;
    ctx.fillText('PARTICIPANT LIVE TERMINAL & VERIFICATION PASS', W / 2, 198);

    const chestY = 270;
    const chestH = 160;
    ctx.fillStyle = palette.chestBoxBg;
    drawRoundRect(ctx, 80, chestY, W - 160, chestH, 28);
    ctx.fill();

    ctx.fillStyle = palette.chestBoxText;
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('OFFICIAL CHEST NUMBER', W / 2, chestY + 45);
    ctx.font = '900 80px sans-serif';
    ctx.fillText(`#${p.chestNumber || '---'}`, W / 2, chestY + 125);

    const team = teams.find((t) => t.id === p.teamId);
    const cat = categories.find((c) => c.id === p.categoryId);

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.textColor;
    ctx.font = 'bold 48px sans-serif';
    const pName = p.name || 'Participant';
    ctx.fillText(pName.length > 28 ? pName.substring(0, 26) + '...' : pName, W / 2, 490);

    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = palette.subTextColor;
    const metaText = `TEAM: ${(team?.name || 'Independent').toUpperCase()}  |  ${(cat?.name || 'General').toUpperCase()}`;
    ctx.fillText(metaText, W / 2, 540);

    const qrSize = 560;
    const qrX = (W - qrSize) / 2;
    const qrY = 590;

    ctx.fillStyle = palette.qrBg;
    ctx.shadowColor = 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    drawRoundRect(ctx, qrX - 25, qrY - 25, qrSize + 50, qrSize + 50, 32);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    drawRoundRect(ctx, qrX - 25, qrY - 25, qrSize + 50, qrSize + 50, 32);
    ctx.stroke();

    let qrUrl = qrDataUrls[p.id];
    if (!qrUrl) {
      const targetUrl = `${window.location.origin}${window.location.pathname}#participant?chest=${encodeURIComponent(p.chestNumber)}`;
      qrUrl = await QRCode.toDataURL(targetUrl, {
        width: 600,
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });
    }

    const qrImg = new Image();
    qrImg.src = qrUrl;
    await new Promise((resolve) => {
      qrImg.onload = resolve;
    });
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    const scanY = 1245;
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.textColor;
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('SCAN WITH YOUR PHONE CAMERA', W / 2, scanY);

    ctx.fillStyle = palette.subTextColor;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(footerHint, W / 2, scanY + 42);

    const itemCount = (p.itemIds || []).filter((id) => items.some((i) => i.id === id)).length;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = palette.accent;
    ctx.fillText(`ENROLLED IN ${itemCount} FESTIVAL PROGRAMME${itemCount === 1 ? '' : 'S'}`, W / 2, scanY + 84);

    const footerY = 1420;
    ctx.fillStyle = palette.footerBg;
    drawRoundRect(ctx, 40, footerY, W - 80, 140, 20);
    ctx.fill();

    ctx.fillStyle = palette.subTextColor;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('PHYSICAL CHEST CARD REVERSE ATTACHMENT', W / 2, footerY + 45);
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`CHEST-ID: ${p.chestNumber} • AUTH-TOKEN: ${p.id.slice(0, 10).toUpperCase()}`, W / 2, footerY + 80);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('POWERED BY AMAZIO OS FESTIVAL TERMINAL', W / 2, footerY + 112);

    return canvas;
  };

  const handleDownloadJpg = async (p: Participant) => {
    try {
      const canvas = await renderCardCanvas(p);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const a = document.createElement('a');
      const safeName = (p.name || 'Participant').replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `Chest_${p.chestNumber}_${safeName}_QR_Card.jpg`;
      a.href = dataUrl;
      a.click();
    } catch (err) {
      console.error('Error downloading card JPG', err);
      alert('Failed to generate card image. Please try again.');
    }
  };

  const handleDownloadBulkZip = async () => {
    const selected = filteredParticipants.filter((p) => selectedIds.includes(p.id));
    if (selected.length === 0) {
      alert('Please select at least one participant.');
      return;
    }

    setIsExportingZip(true);
    const zip = new JSZip();
    const total = selected.length;

    try {
      for (let i = 0; i < total; i++) {
        const p = selected[i];
        setZipProgress({
          current: i + 1,
          total,
          stage: `Generating Chest #${p.chestNumber} (${p.name})...`,
        });
        const canvas = await renderCardCanvas(p);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92));
        if (blob) {
          const safeName = (p.name || 'Participant').replace(/[^a-zA-Z0-9_-]/g, '_');
          const fileName = `Chest_${p.chestNumber}_${safeName}_QR.jpg`;
          zip.file(fileName, blob);
        }
        if (i % 5 === 0) {
          await new Promise((r) => setTimeout(r, 20));
        }
      }

      setZipProgress({ current: total, total, stage: 'Packaging ZIP file...' });
      const content = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      const a = document.createElement('a');
      const teamLabel =
        selectedTeamId !== 'ALL'
          ? (teams.find((t) => t.id === selectedTeamId)?.name || 'Team').replace(/[^a-zA-Z0-9_-]/g, '_')
          : 'All_Teams';
      a.download = `Amazio_Chest_QR_Cards_${teamLabel}.zip`;
      a.href = URL.createObjectURL(content);
      a.click();
    } catch (err) {
      console.error('Error generating bulk ZIP', err);
      alert('Encountered an issue while packaging the cards ZIP.');
    } finally {
      setIsExportingZip(false);
      setZipProgress(null);
    }
  };

  const handlePrintSheet = () => {
    const selected = filteredParticipants.filter((p) => selectedIds.includes(p.id));
    if (selected.length === 0) {
      alert('Please select at least one participant.');
      return;
    }
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow popups to open the print sheet.');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Chest Card Back QR Codes - Print Sheet</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0; padding: 0; background: #fff; color: #111;
          }
          .print-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12mm; }
          .card {
            border: 2px dashed #999; border-radius: 12px; padding: 14px;
            box-sizing: border-box; text-align: center; page-break-inside: avoid;
            display: flex; flex-direction: column; justify-content: space-between; height: 125mm;
          }
          .fest-title { font-size: 11pt; font-weight: 900; color: #065F46; margin-bottom: 2px; text-transform: uppercase; }
          .fest-sub { font-size: 8pt; font-weight: bold; color: #666; margin-bottom: 8px; }
          .chest-badge { background: #047857; color: #fff; padding: 6px; border-radius: 8px; font-size: 20pt; font-weight: 900; margin-bottom: 6px; }
          .p-name { font-size: 13pt; font-weight: bold; margin-bottom: 2px; }
          .p-meta { font-size: 9pt; color: #555; font-weight: 600; margin-bottom: 8px; }
          .qr-wrap { display: flex; justify-content: center; align-items: center; margin: 6px 0; }
          .qr-wrap img { width: 140px; height: 140px; border: 1px solid #ddd; padding: 4px; border-radius: 8px; }
          .scan-hint { font-size: 8pt; font-weight: 800; color: #111; text-transform: uppercase; margin-top: 4px; }
          .scan-sub { font-size: 7pt; color: #666; }
          .card-footer { border-top: 1px solid #eee; padding-top: 4px; font-size: 6.5pt; color: #888; margin-top: 4px; }
        </style>
      </head>
      <body>
        <div class="print-grid">
          ${selected
            .map((p) => {
              const t = teams.find((tm) => tm.id === p.teamId);
              const c = categories.find((cat) => cat.id === p.categoryId);
              const qr = qrDataUrls[p.id] || '';
              return `
                <div class="card">
                  <div>
                    <div class="fest-title">${settings?.heading || 'Amazio Knowledge Fest 2026'}</div>
                    <div class="fest-sub">${settings?.organizingTeam || 'Participant Live Portal Pass'}</div>
                    <div class="chest-badge">CHEST #${p.chestNumber}</div>
                    <div class="p-name">${p.name}</div>
                    <div class="p-meta">Team: ${t?.name || 'N/A'} • ${c?.name || 'General'}</div>
                  </div>
                  <div class="qr-wrap">
                    <img src="${qr}" alt="QR #${p.chestNumber}" />
                  </div>
                  <div>
                    <div class="scan-hint">Scan with phone camera</div>
                    <div class="scan-sub">View remaining programmes, schedule & live results</div>
                    <div class="card-footer">
                      Reverse Chest Badge Attachment • Amazio Fest Terminal
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 600);
          };
        </script>
      </body>
      </html>
    `;
    win.document.write(html);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-hidden animate-in fade-in duration-200">
      <div className="bg-amazio-light-bg dark:bg-amazio-bg border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-white dark:bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <QrCode size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Chest Card Reverse Side Generator
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                  JPG / ZIP
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-zinc-100">
                Participant Chest QR Badges
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-2.5 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-all active:scale-95"
              title="Close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-4 bg-zinc-50 dark:bg-zinc-900/40 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
            <div className="relative flex-1 min-w-[160px] max-w-xs">
              <Search size={14} className="absolute left-3 top-2.5 text-zinc-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search chest or name..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <select
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="py-1.5 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold"
            >
              <option value="ALL">All Teams ({teams.length})</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="py-1.5 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold"
            >
              <option value="ALL">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <span className="text-[10px] font-bold text-zinc-400 px-1.5">Style:</span>
              <button
                onClick={() => setCardTheme('light')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                  cardTheme === 'light' ? 'bg-emerald-600 text-white' : 'text-zinc-600 dark:text-zinc-400'
                }`}
                title="Print Clean Light (Recommended for physical cards)"
              >
                Print Clean
              </button>
              <button
                onClick={() => setCardTheme('emerald')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                  cardTheme === 'emerald' ? 'bg-emerald-600 text-white' : 'text-zinc-600 dark:text-zinc-400'
                }`}
                title="Emerald Festival Theme"
              >
                Emerald
              </button>
              <button
                onClick={() => setCardTheme('dark')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                  cardTheme === 'dark' ? 'bg-emerald-600 text-white' : 'text-zinc-600 dark:text-zinc-400'
                }`}
                title="Luxe Dark Theme"
              >
                Dark
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 transition-all active:scale-95"
            >
              {selectedIds.length === filteredParticipants.length ? (
                <CheckSquare size={14} className="text-emerald-600" />
              ) : (
                <Square size={14} />
              )}
              <span>
                {selectedIds.length === filteredParticipants.length ? 'Deselect All' : 'Select All'} ({selectedIds.length})
              </span>
            </button>

            <button
              onClick={handlePrintSheet}
              disabled={isExportingZip || selectedIds.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-900 text-white dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-white rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50"
              title="Print multi-card sheet on A4"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">Print Sheet (A4)</span>
            </button>

            <button
              onClick={handleDownloadBulkZip}
              disabled={isExportingZip || selectedIds.length === 0}
              className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black uppercase tracking-wider transition-all active:scale-95 disabled:opacity-50 shadow-md shadow-emerald-600/20"
              title="Download selected cards as individual JPG images in a ZIP"
            >
              {isExportingZip ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>Download All ({selectedIds.length}) as ZIP</span>
            </button>
          </div>
        </div>

        {isExportingZip && zipProgress && (
          <div className="bg-emerald-600 text-white px-6 py-2.5 flex items-center justify-between text-xs font-bold animate-pulse">
            <div className="flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" />
              <span>{zipProgress.stage}</span>
            </div>
            <div className="flex items-center gap-3">
              <span>
                {zipProgress.current} / {zipProgress.total}
              </span>
              <div className="w-32 bg-emerald-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-white h-full transition-all duration-150"
                  style={{ width: `${(zipProgress.current / zipProgress.total) * 100}%` }}
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
          {filteredParticipants.length === 0 ? (
            <div className="text-center py-16 text-zinc-400">
              <AlertCircle size={36} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm font-semibold">No participants match your filter criteria.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredParticipants.map((p) => {
                const isSelected = selectedIds.includes(p.id);
                const team = teams.find((t) => t.id === p.teamId);
                const cat = categories.find((c) => c.id === p.categoryId);
                const qr = qrDataUrls[p.id];
                const itemCount = (p.itemIds || []).filter((id) => items.some((i) => i.id === id)).length;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden ${
                      isSelected
                        ? 'bg-white dark:bg-zinc-900 border-emerald-500 shadow-md ring-1 ring-emerald-500/20'
                        : 'bg-white/60 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 opacity-70'
                    }`}
                  >
                    <div className="p-3.5 border-b border-zinc-100 dark:border-zinc-800/80 flex items-start justify-between gap-2 bg-zinc-50/60 dark:bg-zinc-800/30">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleSelect(p.id)}
                          className="text-emerald-600 hover:scale-110 transition-transform"
                        >
                          {isSelected ? <CheckSquare size={18} /> : <Square size={18} className="text-zinc-400" />}
                        </button>
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                            CHEST #{p.chestNumber}
                          </span>
                          <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                            {p.name}
                          </h4>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-300">
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="p-4 flex flex-col items-center justify-center text-center">
                      <div className="relative group p-2 bg-white rounded-2xl shadow-sm border border-zinc-200/80 mb-3">
                        {qr ? (
                          <img src={qr} alt={`QR #${p.chestNumber}`} className="w-32 h-32 object-contain" />
                        ) : (
                          <div className="w-32 h-32 flex items-center justify-center text-zinc-400">
                            <Loader2 size={20} className="animate-spin" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-emerald-950/70 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            onClick={() => setPreviewParticipant(p)}
                            className="p-2 rounded-xl bg-white text-zinc-900 shadow-md hover:scale-105 transition-transform"
                            title="Full Resolution Card Preview"
                          >
                            <Eye size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-0.5">
                        <p className="font-semibold text-zinc-800 dark:text-zinc-200 truncate max-w-[200px]">
                          {team?.name || 'Independent'}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate max-w-[200px]">
                          {cat?.name || 'General Category'}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-2 bg-zinc-50/40 dark:bg-zinc-800/20">
                      <button
                        onClick={() => handleDownloadJpg(p)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all active:scale-95"
                        title="Download individual card as JPG"
                      >
                        <Download size={13} />
                        <span>Download JPG</span>
                      </button>
                      <button
                        onClick={() => {
                          if (onOpenPortal) {
                            onOpenPortal(p.chestNumber);
                          } else {
                            window.open(
                              `${window.location.origin}${window.location.pathname}#participant?chest=${encodeURIComponent(p.chestNumber)}`,
                              '_blank'
                            );
                          }
                        }}
                        className="p-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-all active:scale-95"
                        title="Test Participant Portal Link"
                      >
                        <ExternalLink size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-zinc-500">
            <span>
              Showing <strong>{filteredParticipants.length}</strong> participants
            </span>
            {selectedIds.length > 0 && (
              <span className="ml-2 font-bold text-emerald-600 dark:text-emerald-400">
                ({selectedIds.length} selected for export)
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 font-bold text-zinc-700 dark:text-zinc-300 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      {previewParticipant && (
        <div className="fixed inset-0 z-[1100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 relative">
            <button
              onClick={() => setPreviewParticipant(null)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              <X size={18} />
            </button>
            <div className="text-center mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                Chest Card Reverse Side Preview
              </span>
              <h3 className="text-xl font-black">
                #{previewParticipant.chestNumber} - {previewParticipant.name}
              </h3>
            </div>
            <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border-2 border-dashed border-emerald-500/50 text-center space-y-4">
              <div className="space-y-0.5">
                <p className="text-xs font-black uppercase text-emerald-700 dark:text-emerald-400">
                  {settings?.heading || 'Amazio Knowledge Fest 2026'}
                </p>
                <p className="text-[10px] font-bold text-zinc-400">PARTICIPANT LIVE PORTAL PASS</p>
              </div>
              <div className="py-2 px-4 rounded-xl bg-emerald-600 text-white font-black text-2xl inline-block shadow-sm">
                CHEST #{previewParticipant.chestNumber}
              </div>
              <div className="p-4 bg-white rounded-2xl shadow-sm border border-zinc-200 inline-block">
                {qrDataUrls[previewParticipant.id] && (
                  <img
                    src={qrDataUrls[previewParticipant.id]}
                    alt="QR"
                    className="w-48 h-48 object-contain mx-auto"
                  />
                )}
              </div>
              <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">Scan with any smartphone camera</p>
              <p className="text-[10px] text-zinc-400">
                View remaining programmes, venue timings, points & live declared results.
              </p>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => handleDownloadJpg(previewParticipant)}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
              >
                <Download size={15} />
                <span>Download Print JPG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChestQRBadgeModal;
