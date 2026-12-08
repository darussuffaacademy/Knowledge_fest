import React, { useState, useRef, useMemo, useEffect } from 'react';
import ReactDOM from 'react-dom';
import Card from '../../components/Card';
import { useFirebase } from '../../hooks/useFirebase';
import { 
    X, Users, Trash2, BookText, Database, Info, FileDown, Upload, ArrowRight, 
    Building2, Briefcase, Image as ImageIcon, Check, LayoutTemplate, RotateCcw, 
    ShieldAlert, Award, Edit2, Save, Type, CheckCircle, CheckCircle2, ClipboardList, Plus, FileText, 
    MoreHorizontal, Settings, Palette, Calendar, SlidersHorizontal, MousePointer2, 
    UserCheck, Shield, LayoutDashboard, UserPlus, Medal, Gavel, Timer, Monitor,
    BarChart2, Home, Search, AlertTriangle, ShieldCheck, Download, Sparkles, RefreshCw, Layers, Printer, Trophy,
    Archive, History, ExternalLink, ChevronRight, Lock, KeyRound, Eye, EyeOff
} from 'lucide-react';
import { User, UserRole, AppState, FontConfig, GeneralFontConfig, ProjectorSettings, Edition, ResultStatus } from '../../types';
import { TABS, TAB_DISPLAY_NAMES } from '../../constants';

// Roman numeral helper for prestige festival edition numbering
const toRoman = (num: number): string => {
    const lookup: Record<string, number> = { M: 1000, CM: 900, D: 500, CD: 400, C: 100, XC: 90, L: 50, XL: 40, X: 10, IX: 9, V: 5, IV: 4, I: 1 };
    let roman = '';
    for (const i in lookup) {
        while (num >= lookup[i]) {
            roman += i;
            num -= lookup[i];
        }
    }
    return roman || `${num}`;
};

// --- Helper Component: Image Upload ---
interface ImageUploadProps {
    label: string;
    description: string;
    currentValue: string | undefined;
    onChange: (value: string) => void;
    disabled?: boolean;
}

const ImageUpload: React.FC<ImageUploadProps> = ({ label, description, currentValue, onChange, disabled }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 800 * 1024) {
                alert("File size too large! Please upload an image smaller than 800KB for system stability.");
                return;
            }
            setIsProcessing(true);
            const reader = new FileReader();
            reader.onloadend = () => {
                onChange(reader.result as string);
                setIsProcessing(false);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className={`h-full flex flex-col justify-center border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 bg-zinc-50/50 dark:bg-black/20 ${disabled ? 'opacity-60 pointer-events-none' : 'hover:border-indigo-500/30 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all duration-300'}`}>
            <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-4">{label}</label>
            <div className="flex-grow flex flex-col items-center justify-center gap-4">
                {currentValue ? (
                    <div className="relative w-full aspect-video bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden p-2 group shadow-sm">
                        <img src={currentValue} alt={label} className="max-w-full max-h-full object-contain transition-transform group-hover:scale-105 duration-500" />
                        {!disabled && (
                            <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                <Upload size={20} className="text-white mb-2" />
                                <span className="text-white text-[10px] font-black uppercase tracking-widest">Replace Asset</span>
                            </div>
                        )}
                        {!disabled && (
                             <button 
                                onClick={(e) => { e.stopPropagation(); onChange(''); }} 
                                className="absolute top-2 right-2 p-2 bg-rose-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-lg hover:scale-110 active:scale-95"
                                title="Remove Image"
                            >
                                <Trash2 size={14}/>
                            </button>
                        )}
                    </div>
                ) : (
                    <div 
                        onClick={() => !disabled && fileInputRef.current?.click()}
                        className={`w-full aspect-video bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-700 flex flex-col items-center justify-center gap-3 transition-all ${!disabled ? 'cursor-pointer hover:border-indigo-500/50 hover:shadow-md' : ''} group`}
                    >
                        {isProcessing ? (
                            <RefreshCw className="animate-spin text-indigo-500" size={24} />
                        ) : (
                            <>
                                <div className="p-3 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 group-hover:bg-indigo-50 group-hover:text-indigo-500 dark:group-hover:bg-indigo-900/20 transition-colors">
                                    <ImageIcon size={24} />
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300">Choose Graphic</span>
                            </>
                        )}
                    </div>
                )}
                <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400 text-center max-w-[180px] leading-relaxed opacity-60">{description}</p>
                <input 
                    type="file" 
                    ref={fileInputRef}
                    accept="image/png, image/jpeg, image/svg+xml"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={disabled || isProcessing}
                />
            </div>
        </div>
    );
};

// --- Helper Component: Language Font Card ---
const LanguageFontCard = ({
    title,
    subtitle,
    language,
    currentFont,
    previewText,
    onSave,
    fontFamilyName
}: {
    title: string;
    subtitle: string;
    language: string;
    currentFont?: FontConfig;
    previewText: string;
    onSave: (font: FontConfig | undefined) => Promise<void>;
    fontFamilyName?: string;
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [tempFont, setTempFont] = useState<FontConfig | undefined>(currentFont);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    useEffect(() => {
        if (!isDirty && !isSaving) {
            setTempFont(currentFont);
        }
    }, [currentFont, isDirty, isSaving]);

    // Inject styles for preview
    useEffect(() => {
        const fontToRender = tempFont || currentFont;
        if (fontToRender?.url && fontToRender.family) {
            const styleId = `preview-font-${language}`;
            let style = document.getElementById(styleId) as HTMLStyleElement;
            if (!style) {
                style = document.createElement('style');
                style.id = styleId;
                document.head.appendChild(style);
            }
            style.textContent = `
                @font-face {
                    font-family: '${fontToRender.family}_Preview';
                    src: url('${fontToRender.url}');
                    font-display: swap;
                }
            `;
        }
    }, [tempFont, currentFont, language]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 800 * 1024) { 
                alert("Font file too large! Please upload a file smaller than 800KB.");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64 = reader.result as string;
                const newFont = {
                    name: file.name,
                    url: base64,
                    family: fontFamilyName || `Custom${language.charAt(0).toUpperCase() + language.slice(1)}`
                };
                setTempFont(newFont);
                setIsDirty(true);
                setSaveSuccess(false);
            };
            reader.readAsDataURL(file);
            e.target.value = ''; 
        }
    };

    const handleApply = async () => {
        setIsSaving(true);
        try {
            await onSave(tempFont);
            setIsDirty(false);
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (err) {
            alert("Failed to save font configuration.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemove = async () => {
        if (!confirm(`Are you sure you want to delete the custom ${title} and revert to system default?`)) return;
        setIsSaving(true);
        try {
            await onSave(undefined);
            setTempFont(undefined);
            setIsDirty(false);
        } catch (err) {
            alert("Failed to remove font.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="bg-white dark:bg-[#121412] border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl p-6 sm:p-7 flex flex-col gap-5 relative overflow-hidden group shadow-soft-card">
             <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-[#EEF4FF] dark:bg-blue-950/30 flex items-center justify-center text-[#385596] dark:text-blue-400 border border-[#D4E2F7] dark:border-blue-900/30">
                    <Type size={20} />
                </div>
                <div className="flex-grow">
                    <h3 className="text-amazio-primary dark:text-rose-500 font-serif text-lg font-bold tracking-tight">{title}</h3>
                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 font-medium mt-0.5">{subtitle}</p>
                </div>
                {currentFont && (
                    <button 
                        onClick={handleRemove}
                        className="p-2 text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/10 rounded-full transition-all"
                        title="Remove Custom Font"
                    >
                        <Trash2 size={16} />
                    </button>
                )}
             </div>

             <div className="flex items-center justify-between gap-4">
                <div className="flex-grow min-w-0">
                    <div className="text-[11px] font-semibold text-[#78716C] mb-1">Status</div>
                    <div className="flex items-center gap-2">
                        {currentFont ? (
                            <>
                                <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                                <span className="text-xs font-medium text-[#292524] dark:text-zinc-300 truncate">{currentFont.name}</span>
                            </>
                        ) : (
                            <>
                                <div className="w-2 h-2 rounded-full bg-stone-300 dark:bg-zinc-700"></div>
                                <span className="text-xs font-medium text-[#78716C]">System Default</span>
                            </>
                        )}
                    </div>
                </div>
                <button 
                    onClick={() => (fileInputRef.current as any)?.click()} 
                    className="flex items-center gap-2 px-4 py-2 rounded-full border border-[#E5DFD8] dark:border-zinc-700 bg-[#FAF8F6] dark:bg-zinc-800/50 text-[#292524] dark:text-zinc-300 text-xs font-medium hover:bg-[#F2EDE7] dark:hover:bg-zinc-800 transition-all"
                >
                    <Upload size={14} /> {tempFont ? 'Change File' : 'Upload File'}
                </button>
                <input type="file" ref={fileInputRef as any} className="hidden" accept=".ttf,.otf,.woff,.woff2" onChange={handleFileChange} />
             </div>

             <div className="bg-[#FAF6F2] dark:bg-[#050605] rounded-2xl p-6 border border-[#EAE4DD] dark:border-zinc-800 min-h-[120px] flex flex-col justify-center relative">
                <span className="absolute top-3.5 left-4 text-[10px] font-medium text-[#8E857E]">Live preview</span>
                <p className="text-2xl text-[#1C1917] dark:text-white text-center leading-relaxed" style={{ fontFamily: (tempFont || currentFont) ? `'${(tempFont || currentFont)?.family}_Preview', sans-serif` : 'inherit', direction: language === 'arabic' ? 'rtl' : 'ltr' }}>
                    {previewText}
                </p>
             </div>

             <button
                onClick={handleApply}
                disabled={!isDirty || isSaving}
                className={`w-full py-2.5 px-5 rounded-full font-medium text-sm flex items-center justify-center gap-2 transition-all ${saveSuccess ? 'bg-emerald-600 text-white' : isDirty ? 'bg-[#385596] text-white hover:bg-[#2E467D] shadow-sm' : 'bg-[#F3EFEA] dark:bg-zinc-800/50 text-[#A89F97] dark:text-zinc-600 cursor-not-allowed border border-[#EAE4DD] dark:border-zinc-800'}`}
             >
                {isSaving ? <RefreshCw className="animate-spin" size={16} /> : saveSuccess ? <CheckCircle2 size={16} /> : <CheckCircle size={16} />} 
                {isSaving ? 'Uploading...' : saveSuccess ? 'Registry Applied' : 'Apply Registry'}
             </button>
        </div>
    );
};

// --- Helper Component: User Form Modal ---
const UserFormModal: React.FC<{ 
    isOpen: boolean; 
    onClose: () => void; 
    onSave: (user: Partial<User>) => void; 
    editingUser?: User;
    teams: any[];
    judges: any[];
}> = ({ isOpen, onClose, onSave, editingUser, teams, judges }) => {
    const { currentUser } = useFirebase();
    const [username, setUsername] = useState('');
    const [role, setRole] = useState<UserRole>(UserRole.ADMIN);
    const [assignedEntity, setAssignedEntity] = useState('');

    const availableRoles = useMemo(() => {
        const isAdmin = currentUser?.username?.trim().toLowerCase() === 'admin';
        if (isAdmin) {
            return [UserRole.MANAGER, UserRole.TEAM_LEADER, UserRole.THIRD_PARTY, UserRole.JUDGE];
        }
        return [UserRole.TEAM_LEADER, UserRole.THIRD_PARTY, UserRole.JUDGE];
    }, [currentUser]);

    useEffect(() => {
        if (isOpen) {
            if (editingUser) {
                setUsername(editingUser.username);
                setRole(editingUser.role);
                if (editingUser.role === UserRole.TEAM_LEADER) setAssignedEntity(editingUser.teamId || '');
                else if (editingUser.role === UserRole.JUDGE) setAssignedEntity(editingUser.judgeId || '');
                else setAssignedEntity('');
            } else {
                setUsername('');
                setRole(availableRoles[0] || UserRole.TEAM_LEADER);
                setAssignedEntity('');
            }
        }
    }, [isOpen, editingUser, availableRoles]);

    if (!isOpen) return null;

    const handleSave = () => {
        if (!username) return alert('Username is required');
        const trimmed = username.trim();
        const isAdminAccount = trimmed.toLowerCase() === 'admin';
        const finalUsername = isAdminAccount ? 'Admin' : trimmed;
        const finalRole = isAdminAccount ? UserRole.ADMIN : role;
        
        const payload: any = { username: finalUsername, role: finalRole };
        if (role === UserRole.TEAM_LEADER) payload.teamId = assignedEntity;
        if (role === UserRole.JUDGE) payload.judgeId = assignedEntity;
        if (editingUser) payload.id = editingUser.id;
        
        onSave(payload);
    };

    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div className="bg-white dark:bg-[#121412] w-full max-w-lg rounded-2xl shadow-2xl border border-[#EAE4DD] dark:border-white/10 flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-[#F2EDE7] dark:border-white/5 flex justify-between items-center">
                    <div>
                        <h3 className="text-lg font-bold font-serif tracking-tight leading-none text-amazio-primary dark:text-rose-500">{editingUser ? 'Edit Operator' : 'New Operator'}</h3>
                        <p className="text-xs text-[#6B645E] mt-1">Manage access credentials and role</p>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-colors text-stone-400"><X size={20}/></button>
                </div>
                <div className="p-6 space-y-5">
                    <div>
                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Username</label>
                        <input 
                            type="text" 
                            value={username} 
                            disabled={editingUser?.username?.trim().toLowerCase() === 'admin'}
                            onChange={e => setUsername(e.target.value)} 
                            className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all disabled:opacity-60 disabled:cursor-not-allowed" 
                            placeholder="Enter username" 
                        />
                        {editingUser?.username?.trim().toLowerCase() === 'admin' && (
                            <p className="text-[11px] text-[#78716C] mt-1 pl-1">Primary Admin handle is protected and immutable.</p>
                        )}
                    </div>
                    <div>
                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Role Priority</label>
                        {editingUser?.username?.trim().toLowerCase() === 'admin' ? (
                            <div className="w-full px-4 py-2.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/30 border border-[#D4E2F7] dark:border-blue-900/40 text-sm font-semibold text-[#385596] dark:text-blue-300">
                                Admin (Root Administrator)
                            </div>
                        ) : (
                            <select value={role} onChange={e => { setRole(e.target.value as UserRole); setAssignedEntity(''); }} className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none appearance-none cursor-pointer focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all">
                                {availableRoles.map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        )}
                    </div>
                    {(role === UserRole.TEAM_LEADER || role === UserRole.JUDGE) && (
                        <div>
                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Assigned Entity</label>
                            <select value={assignedEntity} onChange={e => setAssignedEntity(e.target.value)} className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none appearance-none cursor-pointer focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all">
                                <option value="">-- Select Entity --</option>
                                {role === UserRole.TEAM_LEADER && (teams || []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                {role === UserRole.JUDGE && (judges || []).map(j => <option key={j.id} value={j.id}>{j.name}</option>)}
                            </select>
                        </div>
                    )}
                </div>
                <div className="px-6 py-4 border-t border-[#F2EDE7] dark:border-white/5 bg-[#FAF6F2] dark:bg-white/[0.01] flex justify-end gap-2.5">
                    <button onClick={onClose} className="px-4 py-2 rounded-full text-xs font-medium text-[#57534E] hover:bg-stone-200/60 transition-colors">Cancel</button>
                    <button onClick={handleSave} className="px-6 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-medium shadow-sm active:scale-95 transition-all">Save Access</button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- Helper Component: Admin Verify Modal ---
const AdminVerifyModal: React.FC<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    confirmTone?: 'brand' | 'danger';
    expectedCode: string;
    onClose: () => void;
    onVerified: () => Promise<void> | void;
}> = ({ isOpen, title, description, confirmLabel, confirmTone = 'brand', expectedCode, onClose, onVerified }) => {
    const [code, setCode] = useState('');
    const [showCode, setShowCode] = useState(false);
    const [error, setError] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setCode('');
            setShowCode(false);
            setError('');
            setIsVerifying(false);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code.trim()) {
            setError('Please enter the admin access code.');
            return;
        }
        if (code !== expectedCode) {
            setError('Incorrect admin access code. Please try again.');
            return;
        }
        setIsVerifying(true);
        try {
            await onVerified();
            onClose();
        } catch {
            setError('Authorization action failed. Please try again.');
        } finally {
            setIsVerifying(false);
        }
    };

    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div className="bg-white dark:bg-[#121412] w-full max-w-md rounded-2xl shadow-2xl border border-[#EAE4DD] dark:border-zinc-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-[#F2EDE7] dark:border-zinc-800/80 flex justify-between items-start gap-3">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${confirmTone === 'danger' ? 'bg-rose-50 dark:bg-rose-950/30 text-amazio-primary dark:text-rose-400 border-rose-200/70 dark:border-rose-900/40' : 'bg-[#EEF4FF] dark:bg-blue-950/30 text-[#385596] dark:text-blue-400 border-[#D4E2F7] dark:border-blue-900/40'}`}>
                            <Lock size={18} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold font-serif tracking-tight leading-snug text-amazio-primary dark:text-rose-500">{title}</h3>
                            <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">{description}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-colors text-stone-400">
                        <X size={18} />
                    </button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="p-6 space-y-4">
                        <div>
                            <label htmlFor="admin-access-verify-input" className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Admin Access Code</label>
                            <div className="relative">
                                <input
                                    id="admin-access-verify-input"
                                    type={showCode ? 'text' : 'password'}
                                    autoFocus
                                    value={code}
                                    onChange={e => { setCode(e.target.value); if (error) setError(''); }}
                                    placeholder="Enter admin access code"
                                    className="w-full pl-4 pr-11 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCode(v => !v)}
                                    aria-label={showCode ? 'Hide code' : 'Show code'}
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#1C1917] dark:hover:text-zinc-200 transition-colors"
                                >
                                    {showCode ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>
                        {error && (
                            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 text-xs font-medium text-amazio-primary dark:text-rose-400">
                                <AlertTriangle size={14} className="shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                    <div className="px-6 py-4 border-t border-[#F2EDE7] dark:border-zinc-800/80 bg-[#FAF6F2] dark:bg-white/[0.01] flex justify-end gap-2.5">
                        <button type="button" onClick={onClose} disabled={isVerifying} className="px-4 py-2 rounded-full text-xs font-medium text-[#57534E] dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-white/5 transition-colors">Cancel</button>
                        <button type="submit" disabled={isVerifying} className={`px-5 py-2 text-white rounded-full text-xs font-semibold shadow-sm active:scale-95 transition-all disabled:opacity-50 ${confirmTone === 'danger' ? 'bg-amazio-primary hover:bg-rose-700' : 'bg-[#385596] hover:bg-[#2E467D]'}`}>
                            {isVerifying ? 'Verifying...' : confirmLabel}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
};

// --- Utils ---
const SectionTitle = ({ title, icon: Icon }: { title: string, icon?: any, color?: string }) => (
    <div className="flex items-center gap-2.5 mb-4">
        <h3 className="text-lg font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">{title}</h3>
        {Icon && <Icon className="text-[#78716C]" size={17} />}
    </div>
);

const ScopeItem: React.FC<{ label: string, isChecked: boolean, onChange: () => void }> = ({ label, isChecked, onChange }) => (
    <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#FAF8F6] dark:bg-black/20 rounded-xl border border-[#EAE4DD] dark:border-white/5 hover:border-[#D5CCC2] dark:hover:border-zinc-700 transition-colors">
        <span className="text-xs font-medium text-[#292524] dark:text-zinc-300">{label}</span>
        <button onClick={onChange} className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${isChecked ? 'bg-[#385596] text-white' : 'bg-white dark:bg-zinc-800 text-transparent border border-[#D5CCC2] dark:border-zinc-700'}`}>
            {isChecked && <Check size={13} strokeWidth={3} />}
        </button>
    </div>
);

const ToggleItem: React.FC<{ label: string, subtitle?: string, isChecked: boolean, disabled?: boolean, onChange: (v: boolean) => void }> = ({ label, subtitle, isChecked, disabled = false, onChange }) => (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 bg-[#FAF8F6] dark:bg-black/20 rounded-xl border border-[#EAE4DD] dark:border-white/5 transition-colors ${disabled ? 'opacity-70' : 'hover:bg-white dark:hover:bg-zinc-800/80'}`}>
        <div className="min-w-0">
            <span className="text-xs sm:text-[13px] font-medium text-[#292524] dark:text-zinc-300 block">{label}</span>
            {subtitle && <span className="text-[11px] text-[#78716C] dark:text-zinc-500 block mt-0.5">{subtitle}</span>}
        </div>
        <button 
            type="button"
            disabled={disabled}
            onClick={() => { if (!disabled) onChange(!isChecked); }} 
            className={`w-11 h-6 rounded-full relative shrink-0 transition-colors duration-200 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${isChecked ? 'bg-[#385596]' : 'bg-stone-300 dark:bg-zinc-700'}`}
        >
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-200 shadow-xs ${isChecked ? 'left-6' : 'left-1'}`}></div>
        </button>
    </div>
);

// Tab icon map for instructions
const TAB_ICON_MAP: Record<string, React.ElementType> = {
    [TABS.DASHBOARD]: LayoutDashboard,
    [TABS.DATA_ENTRY]: UserPlus,
    [TABS.ITEMS]: ClipboardList,
    [TABS.TEAMS_CATEGORIES]: Users,
    [TABS.GRADE_POINTS]: Medal,
    [TABS.JUDGES_MANAGEMENT]: Gavel,
    [TABS.SCHEDULE]: Calendar,
    [TABS.ITEM_TIMER]: Timer,
    [TABS.SCORING_RESULTS]: Edit2,
    [TABS.POINTS]: BarChart2,
    [TABS.REPORTS]: FileText,
    [TABS.CREATIVE_STUDIO]: Palette,
    [TABS.PROJECTOR]: Monitor,
    [TABS.GENERAL_SETTINGS]: Settings,
};

const PROTECTED_EDIT_OPTIONS = [
    { key: 'institutionCore', label: 'Institution Core', subtitle: 'Event Details · Edit button' },
    { key: 'eventBranding', label: 'Event Branding', subtitle: 'Event Details · Edit button' },
    { key: 'homePage', label: 'Home Page (Landing View)', subtitle: 'Event Details · Edit button' },
    { key: 'festivalEditions', label: 'Festival Editions', subtitle: 'Event Details · Edit edition buttons' },
    { key: 'operators', label: 'Operator Accounts', subtitle: 'Users & Access · Edit operator buttons' },
];

const GeneralSettings: React.FC = () => {
    const { 
        state, updateSettings, updateCustomFonts, updateGeneralCustomFonts, 
        addUser, updateUser, deleteUser, updatePermissions, updateInstruction, 
        backupData, restoreData, resetSystem, settingsSubView: activeTab,
        activeEditionId, activeEdition, editions, switchEdition, createEdition, updateEdition, deleteEdition, currentUser,
        activeProgramme, activeProgrammeId, resetProgrammeData, exportProgrammeJson, importProgrammeJson,
        hasPermission, hasActionPermission, hasSettingsSubViewPermission, isReadOnlyPreview
    } = useFirebase();
    const [showProgResetModal, setShowProgResetModal] = useState(false);
    const [progResetConfirmName, setProgResetConfirmName] = useState('');
    const [progResetStatus, setProgResetStatus] = useState<string | null>(null);
    const [isResettingProg, setIsResettingProg] = useState(false);
    const restoreInputRef = useRef<HTMLInputElement>(null);
    const [isEditingInst, setIsEditingInst] = useState(false);
    const [instData, setInstData] = useState(state?.settings.institutionDetails || { name: '', address: '', email: '', contactNumber: '', description: '', logoUrl: '' });
    const [isEditingOrg, setIsEditingOrg] = useState(false);
    
    const [isAddEditionModalOpen, setIsAddEditionModalOpen] = useState(false);
    const [isEditEditionModalOpen, setIsEditEditionModalOpen] = useState(false);
    const [editingEditionTarget, setEditingEditionTarget] = useState<Edition | null>(null);
    const [isCreatingEdition, setIsCreatingEdition] = useState(false);
    const [isUpdatingEdition, setIsUpdatingEdition] = useState(false);
    const [isSwitchingEdition, setIsSwitchingEdition] = useState<string | null>(null);
    const [editionSearchQuery, setEditionSearchQuery] = useState('');
    const [editionFilterTab, setEditionFilterTab] = useState<'all' | 'active' | 'archived'>('all');
    const [newEditionForm, setNewEditionForm] = useState({
        name: '',
        editionNumber: 2,
        year: '2027',
        copyStructure: true
    });
    const [editEditionForm, setEditEditionForm] = useState({
        name: '',
        year: '2026',
        isArchived: false
    });
    
    const [orgData, setOrgData] = useState({ 
        organizingTeam: state?.settings.organizingTeam || '', 
        heading: state?.settings.heading || '', 
        description: state?.settings.description || '', 
        eventDates: state?.settings.eventDates || [], 
        branding: state?.settings.branding || { eventName: '', description: '', typographyUrl: '', typographyUrlLight: '', typographyUrlDark: '', teamLogoUrl: '' } 
    });

    const [isEditingHome, setIsEditingHome] = useState(false);
    const [homeData, setHomeData] = useState({
        badgeText: state?.settings.homePage?.badgeText ?? 'The Rooted Tree',
        editionText: state?.settings.homePage?.editionText ?? '2026 EDITION',
        heroTitle: state?.settings.homePage?.heroTitle ?? 'AMAZIO',
        heroQuote: state?.settings.homePage?.heroQuote ?? '"Where Art Meets Orchestration"',
        heroDescription: state?.settings.homePage?.heroDescription ?? 'Welcome to the official management terminal for the Art Fest. Explore live results, schedules, and the creative studio through our public channels.',
        portalTitle: state?.settings.homePage?.portalTitle ?? 'Operator Access',
        portalSubtitle: state?.settings.homePage?.portalSubtitle ?? 'Secure Core Authentication',
        showStats: state?.settings.homePage?.showStats !== false,
        showLiveDashboardBtn: state?.settings.homePage?.showLiveDashboardBtn !== false,
        showLiveProjectorBtn: state?.settings.homePage?.showLiveProjectorBtn !== false,
        showCreativeStudioBtn: state?.settings.homePage?.showCreativeStudioBtn !== false,
        customHeroBannerUrl: state?.settings.homePage?.customHeroBannerUrl ?? ''
    });
    
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | undefined>(undefined);
    const [adminVerifyModal, setAdminVerifyModal] = useState<
        | null
        | { mode: 'edit-access-code' }
        | { mode: 'delete-manager'; user: User }
        | { mode: 'unlock-edit'; editKey: string; label: string; user?: User; edition?: Edition }
    >(null);
    const [isAdminCodeEditUnlocked, setIsAdminCodeEditUnlocked] = useState(false);
    const [newAdminCode, setNewAdminCode] = useState('');
    const [confirmAdminCode, setConfirmAdminCode] = useState('');
    const [showNewAdminCode, setShowNewAdminCode] = useState(false);
    const [adminCodeError, setAdminCodeError] = useState('');
    const [adminCodeSavedBanner, setAdminCodeSavedBanner] = useState(false);
    const [isSavingAdminCode, setIsSavingAdminCode] = useState(false);

    const [newFontName, setNewFontName] = useState('');
    const fontUploadInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { if (!isEditingInst && state?.settings.institutionDetails) setInstData(state.settings.institutionDetails); }, [state?.settings.institutionDetails, isEditingInst]);
    useEffect(() => { 
        if (!isEditingOrg && state?.settings) {
            setOrgData({ 
                organizingTeam: state.settings.organizingTeam, 
                heading: state.settings.heading, 
                description: state.settings.description, 
                eventDates: state.settings.eventDates || [], 
                branding: state.settings.branding || { eventName: '', description: '', typographyUrl: '', typographyUrlLight: '', typographyUrlDark: '', teamLogoUrl: '' } 
            }); 
        }
    }, [state?.settings, isEditingOrg]);

    useEffect(() => {
        if (!isEditingHome && state?.settings) {
            setHomeData({
                badgeText: state.settings.homePage?.badgeText ?? 'The Rooted Tree',
                editionText: state.settings.homePage?.editionText ?? '2026 EDITION',
                heroTitle: state.settings.homePage?.heroTitle ?? 'AMAZIO',
                heroQuote: state.settings.homePage?.heroQuote ?? '"Where Art Meets Orchestration"',
                heroDescription: state.settings.homePage?.heroDescription ?? 'Welcome to the official management terminal for the Art Fest. Explore live results, schedules, and the creative studio through our public channels.',
                portalTitle: state.settings.homePage?.portalTitle ?? 'Operator Access',
                portalSubtitle: state.settings.homePage?.portalSubtitle ?? 'Secure Core Authentication',
                showStats: state.settings.homePage?.showStats !== false,
                showLiveDashboardBtn: state.settings.homePage?.showLiveDashboardBtn !== false,
                showLiveProjectorBtn: state.settings.homePage?.showLiveProjectorBtn !== false,
                showCreativeStudioBtn: state.settings.homePage?.showCreativeStudioBtn !== false,
                customHeroBannerUrl: state.settings.homePage?.customHeroBannerUrl ?? ''
            });
        }
    }, [state?.settings, isEditingHome]);

    if (!state) return <div>Loading...</div>;

    if (!currentUser || !hasPermission(TABS.GENERAL_SETTINGS) || (currentUser.role === UserRole.MANAGER && !hasActionPermission('manage'))) {
        return (
            <div className="p-8 sm:p-10 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-center space-y-2 max-w-2xl mx-auto my-8">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                    <ShieldAlert size={24} />
                </div>
                <h3 className="text-lg font-bold text-rose-700 dark:text-rose-300">Settings Access Blocked</h3>
                <p className="text-xs text-rose-600 dark:text-rose-400">
                    Programme Settings access has not been enabled for your account by the Admin Console.
                </p>
            </div>
        );
    }

    const handleSaveInst = async () => { await updateSettings({ institutionDetails: instData }); setIsEditingInst(false); };
    
    const handleSaveOrg = async () => { 
        await updateSettings({ 
            organizingTeam: orgData.organizingTeam, 
            heading: orgData.heading, 
            description: orgData.description, 
            eventDates: orgData.eventDates, 
            branding: {
                ...orgData.branding,
                eventName: orgData.branding?.eventName || '',
                description: orgData.branding?.description || '',
                typographyUrlLight: orgData.branding?.typographyUrlLight || '',
                typographyUrlDark: orgData.branding?.typographyUrlDark || ''
            } 
        }); 
        setIsEditingOrg(false); 
    };

    const handleSaveHome = async () => {
        await updateSettings({
            homePage: homeData
        });
        setIsEditingHome(false);
    };

    const handlePermissionChange = (role: UserRole, tab: string, checked: boolean) => {
        const pages = checked ? Array.from(new Set([...(state.permissions[role] || []), tab])) : (state.permissions[role] || []).filter(p => p !== tab);
        updatePermissions({ role, pages });
    };

    const handleSaveUser = async (userData: Partial<User>) => {
        const isAdmin = currentUser?.username?.trim().toLowerCase() === 'admin';
        const isTargetManagerOrAdmin = userData.role === UserRole.MANAGER || userData.role === UserRole.ADMIN || userData.username?.trim().toLowerCase() === 'admin';
        if (isTargetManagerOrAdmin && !isAdmin) {
            alert("Only the Admin account can assign or edit Manager accounts.");
            return;
        }

        const isUserAdminAccount = userData.username?.trim().toLowerCase() === 'admin';
        const finalRole = isUserAdminAccount 
            ? UserRole.ADMIN 
            : (userData.role === UserRole.ADMIN ? UserRole.MANAGER : userData.role);

        const finalPayload = {
            ...userData,
            username: isUserAdminAccount ? 'Admin' : (userData.username || '').trim(),
            role: finalRole
        };

        if (finalPayload.id) {
            await updateUser(finalPayload as User);
        } else {
            await addUser(finalPayload as Omit<User, 'id'>);
        }
        setIsUserModalOpen(false);
        setEditingUser(undefined);
    };

    const expectedAdminCode = state.settings.adminAccessCode || '1234';
    const protectedEdits = state.settings.adminCodeProtectedEdits || {};
    const protectedEditsCount = PROTECTED_EDIT_OPTIONS.filter(opt => !!protectedEdits[opt.key]).length;

    const handleToggleProtectedEdit = async (key: string, checked: boolean) => {
        if (!isAdminCodeEditUnlocked) return;
        await updateSettings({
            adminCodeProtectedEdits: {
                ...protectedEdits,
                [key]: checked
            }
        });
    };

    const handleEditInstClick = () => {
        if (protectedEdits.institutionCore) {
            setAdminVerifyModal({ mode: 'unlock-edit', editKey: 'institutionCore', label: 'Institution Core' });
            return;
        }
        setIsEditingInst(true);
    };

    const handleEditOrgClick = () => {
        if (protectedEdits.eventBranding) {
            setAdminVerifyModal({ mode: 'unlock-edit', editKey: 'eventBranding', label: 'Event Branding' });
            return;
        }
        setIsEditingOrg(true);
    };

    const handleEditHomeClick = () => {
        if (protectedEdits.homePage) {
            setAdminVerifyModal({ mode: 'unlock-edit', editKey: 'homePage', label: 'Home Page (Landing View)' });
            return;
        }
        setIsEditingHome(true);
    };

    const handleEditUserClick = (user: User) => {
        const isAdmin = currentUser?.username?.trim().toLowerCase() === 'admin';
        const isTargetManagerOrAdmin = user.role === UserRole.MANAGER || user.role === UserRole.ADMIN || user.username.trim().toLowerCase() === 'admin';
        if (isTargetManagerOrAdmin && !isAdmin) {
            alert("Only the Admin can edit Manager accounts.");
            return;
        }
        if (protectedEdits.operators) {
            setAdminVerifyModal({ mode: 'unlock-edit', editKey: 'operators', label: `operator "${user.username}"`, user });
            return;
        }
        setEditingUser(user);
        setIsUserModalOpen(true);
    };

    const handleDeleteUserClick = (user: User) => {
        const isAdmin = currentUser?.username?.trim().toLowerCase() === 'admin';
        const isTargetManagerOrAdmin = user.role === UserRole.MANAGER || user.role === UserRole.ADMIN || user.username.trim().toLowerCase() === 'admin';
        if (isTargetManagerOrAdmin && !isAdmin) {
            alert("Only the Admin can delete Manager accounts.");
            return;
        }
        if (isTargetManagerOrAdmin) {
            setAdminVerifyModal({ mode: 'delete-manager', user });
            return;
        }
        deleteUser(user.id);
    };

    const handleSaveAdminCode = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newAdminCode.trim();
        if (!trimmed) {
            setAdminCodeError('New admin access code cannot be empty.');
            return;
        }
        if (trimmed !== confirmAdminCode.trim()) {
            setAdminCodeError('Access codes do not match.');
            return;
        }
        setIsSavingAdminCode(true);
        try {
            await updateSettings({ adminAccessCode: trimmed });
            setIsAdminCodeEditUnlocked(false);
            setNewAdminCode('');
            setConfirmAdminCode('');
            setShowNewAdminCode(false);
            setAdminCodeError('');
            setAdminCodeSavedBanner(true);
            setTimeout(() => setAdminCodeSavedBanner(false), 3500);
        } catch {
            setAdminCodeError('Failed to update admin access code.');
        } finally {
            setIsSavingAdminCode(false);
        }
    };

    const handleUpdateCustomFont = async (lang: string, font: FontConfig | undefined) => {
        const currentFonts = state.customFonts || {};
        await updateCustomFonts({
            ...currentFonts,
            [lang]: font
        });
    };

    const handleAddGenericFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !newFontName.trim()) return;
        const reader = new FileReader();
        reader.onload = async () => {
            const base64 = reader.result as string;
            const newFont: GeneralFontConfig = {
                id: `font_${Date.now()}`,
                name: file.name,
                url: base64,
                family: newFontName.trim()
            };
            const existing = state.generalCustomFonts || [];
            await updateGeneralCustomFonts([...existing, newFont]);
            setNewFontName('');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleDeleteGenericFont = async (id: string) => {
        const filtered = (state.generalCustomFonts || []).filter(f => f.id !== id);
        await updateGeneralCustomFonts(filtered);
    };

    const handleAddEventDate = (date: string) => {
        if (!date) return;
        if (!orgData.eventDates.includes(date)) {
            setOrgData(prev => ({ ...prev, eventDates: [...prev.eventDates, date] }));
        }
    };

    const handleRemoveEventDate = (date: string) => {
        setOrgData(prev => ({ ...prev, eventDates: prev.eventDates.filter(d => d !== date) }));
    };

    const handleProjectorUpdate = (payload: Partial<ProjectorSettings>) => {
        updateSettings({
            projector: {
                ...(state.settings.projector || {
                    showResults: true,
                    showLeaderboard: true,
                    showStats: true,
                    showUpcoming: true,
                    resultsLimit: 3,
                    pointsLimit: 10,
                    rotationSpeed: 12000
                }),
                ...payload
            }
        });
    };

    const handleReportDefaultUpdate = (payload: Partial<{ defaultShowHeader: boolean, defaultShowFooter: boolean }>) => {
        updateSettings({
            reportSettings: {
                ...(state.settings.reportSettings),
                ...payload
            }
        });
    };

    const handleOpenAddEditionModal = () => {
        const nextNumber = (editions || []).length > 0 ? Math.max(...(editions || []).map(e => e.editionNumber)) + 1 : 2;
        const currentYear = new Date().getFullYear();
        setNewEditionForm({
            name: `Amazio Arts Fest ${currentYear + 1}`,
            editionNumber: nextNumber,
            year: `${currentYear + 1}`,
            copyStructure: true
        });
        setIsAddEditionModalOpen(true);
    };

    const handleCreateEditionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newEditionForm.name.trim()) {
            alert("Please enter a valid edition name.");
            return;
        }
        if (!newEditionForm.editionNumber || newEditionForm.editionNumber < 1) {
            alert("Please enter a valid edition number.");
            return;
        }
        if (editions.some(ed => ed.editionNumber === Number(newEditionForm.editionNumber))) {
            alert(`Edition ${newEditionForm.editionNumber} already exists. Please choose a different edition number.`);
            return;
        }

        setIsCreatingEdition(true);
        try {
            await createEdition({
                name: newEditionForm.name.trim(),
                editionNumber: Number(newEditionForm.editionNumber),
                year: newEditionForm.year,
                copyStructure: newEditionForm.copyStructure
            });
            setIsAddEditionModalOpen(false);
            alert(`Successfully created and switched to Edition ${newEditionForm.editionNumber}: "${newEditionForm.name}"!`);
        } catch (err: any) {
            console.error(err);
            alert("Failed to create new edition: " + (err?.message || "Unknown error"));
        } finally {
            setIsCreatingEdition(false);
        }
    };

    const handleSwitchEditionAction = async (editionId: string) => {
        if (editionId === activeEditionId) return;
        const target = editions.find(e => e.id === editionId);
        if (!target) return;
        
        setIsSwitchingEdition(editionId);
        try {
            await switchEdition(editionId);
        } catch (err) {
            console.error(err);
            alert("Failed to switch edition.");
        } finally {
            setIsSwitchingEdition(null);
        }
    };

    const handleDeleteEditionAction = async (editionId: string, editionName: string) => {
        if (editionId === 'edition_1') {
            alert("Edition 1 represents the historical baseline and cannot be deleted.");
            return;
        }
        if (!confirm(`Are you sure you want to remove edition "${editionName}"? All data within this edition will be removed.`)) {
            return;
        }
        try {
            await deleteEdition(editionId);
        } catch (err) {
            console.error(err);
            alert("Failed to delete edition.");
        }
    };

    const openEditEditionDirect = (ed: Edition) => {
        setEditingEditionTarget(ed);
        setEditEditionForm({
            name: ed.name,
            year: String(ed.year || '2026'),
            isArchived: !!ed.isArchived
        });
        setIsEditEditionModalOpen(true);
    };

    const handleOpenEditEditionModal = (ed: Edition) => {
        if (protectedEdits.festivalEditions) {
            setAdminVerifyModal({ mode: 'unlock-edit', editKey: 'festivalEditions', label: `Edition ${ed.editionNumber}`, edition: ed });
            return;
        }
        openEditEditionDirect(ed);
    };

    const handleUpdateEditionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEditionTarget) return;
        if (!editEditionForm.name.trim()) {
            alert("Please enter a valid edition name.");
            return;
        }

        setIsUpdatingEdition(true);
        try {
            await updateEdition({
                ...editingEditionTarget,
                name: editEditionForm.name.trim(),
                year: editEditionForm.year.trim(),
                isArchived: editEditionForm.isArchived
            });
            setIsEditEditionModalOpen(false);
            setEditingEditionTarget(null);
        } catch (err: any) {
            console.error(err);
            alert("Failed to update edition: " + (err?.message || "Unknown error"));
        } finally {
            setIsUpdatingEdition(false);
        }
    };

    const handleToggleArchiveEdition = async (ed: Edition) => {
        if (ed.id === activeEditionId && !ed.isArchived) {
            if (!confirm(`Edition ${ed.editionNumber} is currently active. Archiving it marks it as historical. Are you sure?`)) {
                return;
            }
        }
        try {
            await updateEdition({
                ...ed,
                isArchived: !ed.isArchived
            });
        } catch (err: any) {
            console.error(err);
            alert("Failed to update archive status.");
        }
    };

    const renderFestivalEditionsCard = () => {
        const isManager = !currentUser || currentUser.role === UserRole.ADMIN || currentUser.role === UserRole.MANAGER;
        const allEditions = editions || [];
        const activeCount = allEditions.filter(e => !e.isArchived).length;
        const archivedCount = allEditions.filter(e => e.isArchived).length;

        // Filter editions based on search query and active tab
        const filteredEditions = allEditions.filter(ed => {
            const q = editionSearchQuery.trim().toLowerCase();
            const matchesQuery = !q || 
                ed.name.toLowerCase().includes(q) || 
                String(ed.editionNumber).includes(q) || 
                toRoman(ed.editionNumber).toLowerCase().includes(q) ||
                String(ed.year).toLowerCase().includes(q);

            if (!matchesQuery) return false;

            if (editionFilterTab === 'active') return !ed.isArchived;
            if (editionFilterTab === 'archived') return !!ed.isArchived;
            return true;
        }).sort((a, b) => b.editionNumber - a.editionNumber);

        return (
            <Card 
                title="Festival Editions & Multi-Year Seasons" 
                action={
                    isManager ? (
                        <div className="flex items-center gap-2.5">
                            <button 
                                onClick={handleOpenAddEditionModal}
                                className="px-4 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-medium flex items-center gap-1.5 shadow-xs transition-all active:scale-[0.98]"
                            >
                                <Plus size={14} strokeWidth={2.5} />
                                <span>Add New Edition</span>
                            </button>
                        </div>
                    ) : null
                }
            >
                <div className="space-y-6">
                    {/* Active Edition Hero Card */}
                    <div className="relative overflow-hidden rounded-2xl border border-[#D4E2F7] dark:border-blue-900/50 bg-[#F4F8FF] dark:bg-blue-950/20 p-5 md:p-6">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
                            <div className="space-y-3 max-w-2xl">
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="px-3 py-1 bg-[#385596] text-white rounded-full text-[11px] font-medium flex items-center gap-1.5">
                                        <Layers size={12} />
                                        <span>Edition {toRoman(activeEdition?.editionNumber || 1)} ({activeEdition?.editionNumber || 1})</span>
                                    </div>
                                    <div className="px-3 py-1 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 rounded-full text-[11px] font-medium flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        <span>Active Live Workspace</span>
                                    </div>
                                    <span className="px-3 py-1 bg-white dark:bg-white/5 border border-[#E5DFD8] dark:border-zinc-800 text-[#44403C] dark:text-zinc-300 rounded-full text-[11px] font-medium">
                                        Festival Year {activeEdition?.year || '2026'}
                                    </span>
                                    {activeEdition?.isArchived && (
                                        <span className="px-2.5 py-1 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40 rounded-full text-[11px] font-medium flex items-center gap-1">
                                            <Archive size={11} />
                                            Archived Season
                                        </span>
                                    )}
                                </div>
                                
                                <div>
                                    <div className="flex items-center gap-2.5">
                                        <h3 className="text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">
                                            {activeEdition?.name || 'Amazio Knowledge Fest 2026'}
                                        </h3>
                                        {isManager && activeEdition && (
                                            <button 
                                                onClick={() => handleOpenEditEditionModal(activeEdition)}
                                                className="p-1.5 text-stone-400 hover:text-[#385596] dark:hover:text-blue-400 hover:bg-white dark:hover:bg-zinc-800 rounded-full transition-all"
                                                title="Edit Season Details"
                                            >
                                                <Edit2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1 leading-relaxed">
                                        All entries, scores, jury evaluations, tabulation, results, schedules, and analytics in the application are currently scoped exclusively to this edition.
                                    </p>
                                </div>
                            </div>

                            {/* Fast Switch & Management Controls */}
                            <div className="flex-shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-white dark:bg-zinc-900 p-2.5 rounded-2xl border border-[#DCE5F2] dark:border-zinc-800">
                                <div className="px-2.5 py-0.5">
                                    <span className="text-[11px] font-medium text-[#78716C] block">Switch Workspace</span>
                                    <span className="text-xs font-semibold text-[#1C1917] dark:text-zinc-200 truncate max-w-[160px] block">
                                        Edition {activeEdition?.editionNumber} · {activeEdition?.year}
                                    </span>
                                </div>
                                <select 
                                    value={activeEditionId} 
                                    onChange={(e) => handleSwitchEditionAction(e.target.value)}
                                    disabled={!isManager || isSwitchingEdition !== null}
                                    className="px-4 py-2 bg-[#EEF4FF] dark:bg-zinc-800 border border-[#C7D8F5] dark:border-zinc-700 text-[#1E3A6E] dark:text-blue-300 rounded-full text-xs font-medium outline-none cursor-pointer focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all disabled:opacity-50"
                                >
                                    {allEditions.map(ed => (
                                        <option key={ed.id} value={ed.id}>
                                            Edition {ed.editionNumber} ({toRoman(ed.editionNumber)}) — {ed.name} [{ed.year}] {ed.id === activeEditionId ? '✓ Active' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Live Scoped Metrics Summary */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-[#DCE5F2] dark:border-zinc-800/80">
                            <div className="bg-white dark:bg-zinc-900/60 p-3.5 rounded-xl border border-[#EAE4DD] dark:border-zinc-800 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/50 text-[#385596] dark:text-blue-400">
                                    <Users size={16} />
                                </div>
                                <div>
                                    <span className="text-[11px] font-medium text-[#78716C] block">Enrolled Teams</span>
                                    <span className="text-base font-bold text-[#1C1917] dark:text-white">{state?.teams?.length || 0}</span>
                                </div>
                            </div>
                            <div className="bg-white dark:bg-zinc-900/60 p-3.5 rounded-xl border border-[#EAE4DD] dark:border-zinc-800 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#EEF4FF] dark:bg-purple-950/50 text-[#385596] dark:text-purple-400">
                                    <UserCheck size={16} />
                                </div>
                                <div>
                                    <span className="text-[11px] font-medium text-[#78716C] block">Delegates</span>
                                    <span className="text-base font-bold text-[#1C1917] dark:text-white">{state?.participants?.length || 0}</span>
                                </div>
                            </div>
                            <div className="bg-white dark:bg-zinc-900/60 p-3.5 rounded-xl border border-[#EAE4DD] dark:border-zinc-800 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#EEF4FF] dark:bg-amber-950/50 text-[#385596] dark:text-amber-400">
                                    <LayoutDashboard size={16} />
                                </div>
                                <div>
                                    <span className="text-[11px] font-medium text-[#78716C] block">Programmes</span>
                                    <span className="text-base font-bold text-[#1C1917] dark:text-white">{state?.items?.length || 0}</span>
                                </div>
                            </div>
                            <div className="bg-white dark:bg-zinc-900/60 p-3.5 rounded-xl border border-[#EAE4DD] dark:border-zinc-800 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                                    <Trophy size={16} />
                                </div>
                                <div>
                                    <span className="text-[11px] font-medium text-[#78716C] block">Declared</span>
                                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                                        {(state?.results || []).filter(r => r.status === ResultStatus.DECLARED).length}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Directory & Management Controls Toolbar */}
                    <div className="space-y-4 pt-1">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <h4 className="text-sm font-semibold text-amazio-primary dark:text-rose-500">
                                    All Registered Editions ({allEditions.length})
                                </h4>
                                <span className="text-stone-300 dark:text-zinc-700">·</span>
                                <span className="text-xs text-[#6B645E] dark:text-zinc-400">
                                    {activeCount} active · {archivedCount} archived
                                </span>
                            </div>

                            {/* Search & Segmented Filter Bar */}
                            <div className="flex flex-wrap items-center gap-2.5">
                                {/* Filter Tabs Segmented Control */}
                                <div className="flex items-center bg-[#FAF6F2] dark:bg-zinc-900 p-1 rounded-full border border-[#E5DFD8] dark:border-zinc-800 text-xs">
                                    <button 
                                        type="button"
                                        onClick={() => setEditionFilterTab('all')}
                                        className={`px-3 py-1 rounded-full font-medium text-xs transition-all ${
                                            editionFilterTab === 'all' 
                                                ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-400 shadow-xs' 
                                                : 'text-[#6B645E] hover:text-[#1C1917] dark:hover:text-zinc-200'
                                        }`}
                                    >
                                        All ({allEditions.length})
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={() => setEditionFilterTab('active')}
                                        className={`px-3 py-1 rounded-full font-medium text-xs transition-all ${
                                            editionFilterTab === 'active' 
                                                ? 'bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-xs' 
                                                : 'text-[#6B645E] hover:text-[#1C1917] dark:hover:text-zinc-200'
                                        }`}
                                    >
                                        Active ({activeCount})
                                    </button>
                                    <button 
                                        type="button"
                                        onClick={() => setEditionFilterTab('archived')}
                                        className={`px-3 py-1 rounded-full font-medium text-xs transition-all ${
                                            editionFilterTab === 'archived' 
                                                ? 'bg-white dark:bg-zinc-800 text-amber-600 dark:text-amber-400 shadow-xs' 
                                                : 'text-[#6B645E] hover:text-[#1C1917] dark:hover:text-zinc-200'
                                        }`}
                                    >
                                        Archived ({archivedCount})
                                    </button>
                                </div>

                                {/* Real-time Search Input */}
                                <div className="relative">
                                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                                    <input 
                                        type="text" 
                                        value={editionSearchQuery}
                                        onChange={(e) => setEditionSearchQuery(e.target.value)}
                                        placeholder="Search editions..."
                                        className="pl-9 pr-8 py-1.5 bg-white dark:bg-zinc-900 border border-[#E4DDD5] dark:border-zinc-800 rounded-full text-xs font-medium text-[#1C1917] dark:text-zinc-200 placeholder-[#8E857E] outline-none focus:bg-[#EEF4FF]/50 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all w-44 sm:w-52"
                                    />
                                    {editionSearchQuery && (
                                        <button 
                                            onClick={() => setEditionSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-zinc-200"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Available Editions Grid */}
                        {filteredEditions.length === 0 ? (
                            <div className="p-8 text-center bg-[#FAF8F6] dark:bg-zinc-900/30 rounded-2xl border border-dashed border-[#E4DDD5] dark:border-zinc-800">
                                <Layers size={28} className="mx-auto text-stone-300 dark:text-zinc-700 mb-2" />
                                <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400">No festival editions match your filters.</p>
                                <button 
                                    onClick={() => { setEditionSearchQuery(''); setEditionFilterTab('all'); }}
                                    className="mt-2 text-xs font-medium text-[#385596] dark:text-blue-400 hover:underline"
                                >
                                    Reset search filters
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredEditions.map((ed) => {
                                    const isActive = ed.id === activeEditionId;
                                    const isSwitchingThis = isSwitchingEdition === ed.id;

                                    return (
                                        <div 
                                            key={ed.id}
                                            className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-4 ${
                                                isActive 
                                                    ? 'bg-white dark:bg-[#141815] border-[#385596]/50 dark:border-blue-500/60 shadow-xs ring-1 ring-[#385596]/15' 
                                                    : 'bg-[#FAF8F6] dark:bg-[#111412]/80 border-[#EAE4DD] dark:border-zinc-800/80 hover:border-[#D5CCC2] dark:hover:border-zinc-700'
                                            }`}
                                        >
                                            <div className="space-y-2.5">
                                                {/* Header row with badges */}
                                                <div className="flex items-start justify-between gap-2.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-serif font-bold text-xs ${
                                                            isActive 
                                                                ? 'bg-[#385596] text-white' 
                                                                : 'bg-[#EDE7E0] dark:bg-zinc-800 text-[#44403C] dark:text-zinc-300'
                                                        }`}>
                                                            {toRoman(ed.editionNumber)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-xs font-semibold text-[#385596] dark:text-blue-400">
                                                                    Edition {ed.editionNumber}
                                                                </span>
                                                                <span className="text-stone-300 dark:text-zinc-700">·</span>
                                                                <span className="text-xs text-[#6B645E] dark:text-zinc-400">
                                                                    {ed.year}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                                        {isActive && (
                                                            <span className="px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50 rounded-full text-[11px] font-medium flex items-center gap-1">
                                                                <Check size={11} strokeWidth={2.5} />
                                                                <span>Current</span>
                                                            </span>
                                                        )}
                                                        {ed.isArchived && (
                                                            <span className="px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 rounded-full text-[11px] font-medium flex items-center gap-1">
                                                                <Archive size={10} />
                                                                <span>Archived</span>
                                                            </span>
                                                        )}
                                                        {ed.id === 'edition_1' && (
                                                            <span className="px-2.5 py-0.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-400 text-[11px] font-medium border border-[#D4E2F7] dark:border-blue-900/40">
                                                                Base
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Title & info */}
                                                <div>
                                                    <h4 className="text-base font-bold text-[#1C1917] dark:text-white tracking-tight">
                                                        {ed.name}
                                                    </h4>
                                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1">
                                                        {isActive 
                                                            ? 'Active live workspace for tabulation and scoring' 
                                                            : ed.isArchived 
                                                                ? 'Preserved historical dataset archive' 
                                                                : 'Independent multi-year season ready for activation'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Action bar */}
                                            <div className="flex items-center justify-between pt-3 border-t border-[#EAE4DD] dark:border-zinc-800/60 mt-auto text-xs">
                                                <div>
                                                    {isActive ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                            Active Workspace
                                                        </span>
                                                    ) : (
                                                        <span className="text-[#78716C]">
                                                            {ed.isArchived ? 'Historical Archive' : 'Standalone Season'}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    {/* Switch Button */}
                                                    {!isActive && isManager && (
                                                        <button 
                                                            onClick={() => handleSwitchEditionAction(ed.id)}
                                                            disabled={isSwitchingThis}
                                                            className="px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-[#385596] hover:text-white text-[#1C1917] dark:text-zinc-200 border border-[#E5DFD8] dark:border-zinc-700 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 disabled:opacity-50"
                                                        >
                                                            {isSwitchingThis ? (
                                                                <RefreshCw size={11} className="animate-spin" />
                                                            ) : (
                                                                <RotateCcw size={11} />
                                                            )}
                                                            <span>Switch</span>
                                                        </button>
                                                    )}

                                                    {/* Edit Button */}
                                                    {isManager && (
                                                        <button 
                                                            onClick={() => handleOpenEditEditionModal(ed)}
                                                            className="p-1.5 text-stone-400 hover:text-[#385596] dark:hover:text-blue-400 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-all"
                                                            title="Edit Edition Information"
                                                        >
                                                            <Edit2 size={13} />
                                                        </button>
                                                    )}

                                                    {/* Archive Toggle Button */}
                                                    {isManager && (
                                                        <button 
                                                            onClick={() => handleToggleArchiveEdition(ed)}
                                                            className={`p-1.5 rounded-full transition-all ${
                                                                ed.isArchived 
                                                                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30' 
                                                                    : 'text-stone-400 hover:text-amber-600 hover:bg-stone-100 dark:hover:bg-white/5'
                                                            }`}
                                                            title={ed.isArchived ? "Unarchive Season" : "Archive Season"}
                                                        >
                                                            <Archive size={13} />
                                                        </button>
                                                    )}

                                                    {/* Delete Button */}
                                                    {!isActive && ed.id !== 'edition_1' && isManager && (
                                                        <button 
                                                            onClick={() => handleDeleteEditionAction(ed.id, ed.name)}
                                                            className="p-1.5 text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-full transition-all"
                                                            title="Delete Edition"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </Card>
        );
    };

    const renderTabContent = () => {
        if (!hasSettingsSubViewPermission(activeTab)) {
            return (
                <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-center">
                    <h3 className="text-lg font-bold text-rose-700 dark:text-rose-300">Settings Section Restricted</h3>
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">Admin governance has restricted access to this Settings sub-section for your manager account.</p>
                </div>
            );
        }
        switch(activeTab) {
            case 'details':
                return (
                    <div className="space-y-10 animate-in slide-in-from-left duration-500">
                        {/* Festival Editions Management */}
                        {renderFestivalEditionsCard()}

                        {/* Institution Core */}
                        <Card 
                            title="Institution Core" 
                            action={
                                isEditingInst ? (
                                    <button onClick={handleSaveInst} className="px-4 py-1.5 text-white bg-[#385596] hover:bg-[#2E467D] rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors">
                                        <Check size={14}/> Save Changes
                                    </button>
                                ) : (
                                    <button 
                                        onClick={handleEditInstClick} 
                                        title={protectedEdits.institutionCore ? "Admin access code required" : "Edit Institution Core"}
                                        className="px-4 py-1.5 text-[#292524] dark:text-zinc-200 bg-[#FAF8F6] dark:bg-zinc-800 hover:bg-[#F2EDE7] border border-[#E5DFD8] dark:border-zinc-700 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors"
                                    >
                                        {protectedEdits.institutionCore ? <Lock size={12} className="text-[#385596] dark:text-blue-400" /> : <Edit2 size={13}/>} Edit
                                    </button>
                                )
                            }
                        >
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 space-y-5">
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Legal Name</label>
                                        <input 
                                            type="text" 
                                            value={instData.name} 
                                            onChange={e => setInstData({...instData, name: e.target.value})} 
                                            disabled={!isEditingInst} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingInst ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Official Institution Name"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Postal Address</label>
                                        <textarea 
                                            rows={2}
                                            value={instData.address} 
                                            onChange={e => setInstData({...instData, address: e.target.value})} 
                                            disabled={!isEditingInst} 
                                            className={`w-full px-4 py-3 border rounded-2xl text-sm font-medium outline-none transition-all resize-none ${isEditingInst ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Full Postal Address"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Email</label>
                                            <input 
                                                type="email" 
                                                value={instData.email} 
                                                onChange={e => setInstData({...instData, email: e.target.value})} 
                                                disabled={!isEditingInst} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingInst ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="contact@institution.com"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Contact No</label>
                                            <input 
                                                type="tel" 
                                                value={instData.contactNumber} 
                                                onChange={e => setInstData({...instData, contactNumber: e.target.value})} 
                                                disabled={!isEditingInst} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingInst ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="+91 XXXXXXXXXX"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="lg:col-span-1 h-full">
                                    <div className="h-full flex flex-col">
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Institutional Emblem</label>
                                        <div className="flex-grow">
                                            <ImageUpload 
                                                label="" 
                                                description="Primary watermark for reports and certificates." 
                                                currentValue={instData.logoUrl} 
                                                onChange={v => setInstData({...instData, logoUrl: v})} 
                                                disabled={!isEditingInst}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>

                        {/* Event Branding */}
                        <Card 
                            title="Event Branding" 
                            action={
                                isEditingOrg ? (
                                    <button onClick={handleSaveOrg} className="px-4 py-1.5 text-white bg-[#385596] hover:bg-[#2E467D] rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors">
                                        <Check size={14}/> Save Changes
                                    </button>
                                ) : (
                                    <button 
                                        onClick={handleEditOrgClick} 
                                        title={protectedEdits.eventBranding ? "Admin access code required" : "Edit Event Branding"}
                                        className="px-4 py-1.5 text-[#292524] dark:text-zinc-200 bg-[#FAF8F6] dark:bg-zinc-800 hover:bg-[#F2EDE7] border border-[#E5DFD8] dark:border-zinc-700 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors"
                                    >
                                        {protectedEdits.eventBranding ? <Lock size={12} className="text-[#385596] dark:text-blue-400" /> : <Edit2 size={13}/>} Edit
                                    </button>
                                )
                            }
                        >
                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                                <div className="lg:col-span-2 space-y-5">
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Main Branding Title</label>
                                        <input 
                                            type="text" 
                                            value={orgData.branding?.eventName || ''} 
                                            onChange={e => setOrgData(prev => ({...prev, branding: {...(prev.branding || {}), eventName: e.target.value}}))} 
                                            disabled={!isEditingOrg} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingOrg ? 'bg-[#EEF4FF] dark:bg-blue-950/20 border-[#C7D8F5] dark:border-blue-800 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Primary heading for reports"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Festival Theme Title</label>
                                        <input 
                                            type="text" 
                                            value={orgData.heading} 
                                            onChange={e => setOrgData({...orgData, heading: e.target.value})} 
                                            disabled={!isEditingOrg} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingOrg ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="e.g. AMAZIO 2026"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Branding Subtitle / Description</label>
                                        <input 
                                            type="text" 
                                            value={orgData.branding?.description || ''} 
                                            onChange={e => setOrgData(prev => ({...prev, branding: {...(prev.branding || {}), description: e.target.value}}))} 
                                            disabled={!isEditingOrg} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingOrg ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Secondary subtitle for reports"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Organizing Body</label>
                                        <input 
                                            type="text" 
                                            value={orgData.organizingTeam} 
                                            onChange={e => setOrgData({...orgData, organizingTeam: e.target.value})} 
                                            disabled={!isEditingOrg} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingOrg ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="e.g. Student's Union 2024"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5 flex items-center gap-2">Main Event Dates <Calendar size={13}/></label>
                                        <div className={`w-full p-2.5 bg-[#FAF8F6] dark:bg-black/20 border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl ${!isEditingOrg ? 'opacity-60 pointer-events-none' : ''}`}>
                                            <div className="flex flex-wrap gap-2 mb-1">
                                                {(orgData.eventDates || []).map((date, idx) => (
                                                    <div key={idx} className="flex items-center gap-2 pl-3 pr-2 py-1 bg-white dark:bg-zinc-800 rounded-full text-xs font-medium text-[#292524] dark:text-zinc-300 border border-[#E5DFD8] dark:border-zinc-700">
                                                        {date}
                                                        {isEditingOrg && (
                                                            <button onClick={() => handleRemoveEventDate(date)} className="p-0.5 rounded-full hover:bg-stone-200 dark:hover:bg-zinc-600 transition-colors">
                                                                <X size={12} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                {isEditingOrg && (
                                                    <input 
                                                        type="date" 
                                                        className="bg-transparent border-none text-xs font-medium text-stone-600 focus:ring-0 outline-none h-8"
                                                        onChange={(e) => { handleAddEventDate(e.target.value); e.target.value = ''; }} 
                                                    />
                                                )}
                                            </div>
                                            {orgData.eventDates.length === 0 && <p className="text-xs text-[#78716C] px-2 pb-1">Add all main festival days to highlight them on generated posters.</p>}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Dashboard Tagline</label>
                                        <textarea 
                                            rows={2}
                                            value={orgData.description} 
                                            onChange={e => setOrgData({...orgData, description: e.target.value})} 
                                            disabled={!isEditingOrg} 
                                            className={`w-full px-4 py-3 border rounded-2xl text-sm font-medium outline-none transition-all resize-none ${isEditingOrg ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Short tagline or motto..."
                                        />
                                    </div>
                                </div>
                                <div className="lg:col-span-1 h-full">
                                    <div className="h-full flex flex-col">
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Logo (Light Theme)</label>
                                        <div className="flex-grow">
                                            <ImageUpload 
                                                label="" 
                                                description="Logo used as a subtle watermark in reports." 
                                                currentValue={orgData.branding?.typographyUrlLight || ''} 
                                                onChange={v => setOrgData(prev => ({...prev, branding: {...(prev.branding || {}), typographyUrlLight: v}}))} 
                                                disabled={!isEditingOrg}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="lg:col-span-1 h-full">
                                    <div className="h-full flex flex-col">
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Logo (Dark Theme)</label>
                                        <div className="flex-grow">
                                            <ImageUpload 
                                                label="" 
                                                description="Logo displayed during Dark Theme mode." 
                                                currentValue={orgData.branding?.typographyUrlDark || ''} 
                                                onChange={v => setOrgData(prev => ({...prev, branding: {...(prev.branding || {}), typographyUrlDark: v}}))} 
                                                disabled={!isEditingOrg}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>

                        {/* Home Page (Landing View) */}
                        <Card 
                            title="Home Page (Landing View)" 
                            action={
                                isEditingHome ? (
                                    <button onClick={handleSaveHome} className="px-4 py-1.5 text-white bg-[#385596] hover:bg-[#2E467D] rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors">
                                        <Check size={14}/> Save Changes
                                    </button>
                                ) : (
                                    <button 
                                        onClick={handleEditHomeClick} 
                                        title={protectedEdits.homePage ? "Admin access code required" : "Edit Home Page"}
                                        className="px-4 py-1.5 text-[#292524] dark:text-zinc-200 bg-[#FAF8F6] dark:bg-zinc-800 hover:bg-[#F2EDE7] border border-[#E5DFD8] dark:border-zinc-700 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors"
                                    >
                                        {protectedEdits.homePage ? <Lock size={12} className="text-[#385596] dark:text-blue-400" /> : <Edit2 size={13}/>} Edit
                                    </button>
                                )
                            }
                        >
                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                                <div className="lg:col-span-3 space-y-5">
                                    {/* Top Badges and Titles */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Theme Tagline / Badge</label>
                                            <input 
                                                type="text" 
                                                value={homeData.badgeText} 
                                                onChange={e => setHomeData({...homeData, badgeText: e.target.value})} 
                                                disabled={!isEditingHome} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="e.g. The Rooted Tree"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Edition Tag</label>
                                            <input 
                                                type="text" 
                                                value={homeData.editionText} 
                                                onChange={e => setHomeData({...homeData, editionText: e.target.value})} 
                                                disabled={!isEditingHome} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="e.g. 2026 EDITION"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Hero Title (Fallback)</label>
                                            <input 
                                                type="text" 
                                                value={homeData.heroTitle} 
                                                onChange={e => setHomeData({...homeData, heroTitle: e.target.value})} 
                                                disabled={!isEditingHome} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="e.g. AMAZIO"
                                            />
                                        </div>
                                    </div>

                                    {/* Slogan and Description */}
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Hero Quote / Slogan</label>
                                        <input 
                                            type="text" 
                                            value={homeData.heroQuote} 
                                            onChange={e => setHomeData({...homeData, heroQuote: e.target.value})} 
                                            disabled={!isEditingHome} 
                                            className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder='e.g. "Where Art Meets Orchestration"'
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Welcome Text / Description</label>
                                        <textarea 
                                            rows={2}
                                            value={homeData.heroDescription} 
                                            onChange={e => setHomeData({...homeData, heroDescription: e.target.value})} 
                                            disabled={!isEditingHome} 
                                            className={`w-full px-4 py-3 border rounded-2xl text-sm font-medium outline-none transition-all resize-none ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                            placeholder="Welcome message paragraph for visitors..."
                                        />
                                    </div>

                                    {/* Portal Titles */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Operator Portal Title</label>
                                            <input 
                                                type="text" 
                                                value={homeData.portalTitle} 
                                                onChange={e => setHomeData({...homeData, portalTitle: e.target.value})} 
                                                disabled={!isEditingHome} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="e.g. Operator Access"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Portal Subtitle</label>
                                            <input 
                                                type="text" 
                                                value={homeData.portalSubtitle} 
                                                onChange={e => setHomeData({...homeData, portalSubtitle: e.target.value})} 
                                                disabled={!isEditingHome} 
                                                className={`w-full px-4 py-2.5 border rounded-full text-sm font-medium outline-none transition-all ${isEditingHome ? 'bg-white dark:bg-black/20 border-[#DCE5F2] dark:border-zinc-700 focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15' : 'bg-[#FAF8F6] dark:bg-black/20 border-[#EAE4DD] dark:border-zinc-800 text-[#78716C] cursor-not-allowed'}`}
                                                placeholder="e.g. Secure Core Authentication"
                                            />
                                        </div>
                                    </div>

                                    {/* Visibility Toggles */}
                                    <div>
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-2.5">Display Components & Quick Links</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <ToggleItem 
                                                label="Show Statistics Counter Cards" 
                                                isChecked={homeData.showStats} 
                                                onChange={v => isEditingHome && setHomeData({...homeData, showStats: v})} 
                                            />
                                            <ToggleItem 
                                                label="Show Live Dashboard CTA" 
                                                isChecked={homeData.showLiveDashboardBtn} 
                                                onChange={v => isEditingHome && setHomeData({...homeData, showLiveDashboardBtn: v})} 
                                            />
                                            <ToggleItem 
                                                label="Show Live Projector CTA" 
                                                isChecked={homeData.showLiveProjectorBtn} 
                                                onChange={v => isEditingHome && setHomeData({...homeData, showLiveProjectorBtn: v})} 
                                            />
                                            <ToggleItem 
                                                label="Show Creative Studio CTA" 
                                                isChecked={homeData.showCreativeStudioBtn} 
                                                onChange={v => isEditingHome && setHomeData({...homeData, showCreativeStudioBtn: v})} 
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Custom Hero Graphic */}
                                <div className="lg:col-span-1 h-full">
                                    <div className="h-full flex flex-col">
                                        <label className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Custom Hero Banner</label>
                                        <div className="flex-grow">
                                            <ImageUpload 
                                                label="" 
                                                description="Optional hero graphic override for the landing page header." 
                                                currentValue={homeData.customHeroBannerUrl} 
                                                onChange={v => setHomeData({...homeData, customHeroBannerUrl: v})} 
                                                disabled={!isEditingHome}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    </div>
                );
            case 'display': 
                return (
                    <div className="space-y-8 animate-in slide-in-from-right duration-500">
                        {/* 1. Brand Identity & Typography */}
                        <div className="grid grid-cols-1 gap-8">
                            <Card title="Identity & Typography">
                                <div className="space-y-10">
                                    {/* Language Fonts */}
                                    <div className="grid grid-cols-1 gap-6">
                                        <LanguageFontCard 
                                            title="English Primary"
                                            subtitle="Main Brand Font"
                                            language="englishPrimary"
                                            fontFamilyName="EnglishPrimary"
                                            previewText="Brand Identity Title"
                                            currentFont={state.customFonts?.englishPrimary}
                                            onSave={(f) => handleUpdateCustomFont('englishPrimary', f)}
                                        />
                                        <LanguageFontCard 
                                            title="English Secondary"
                                            subtitle="UI & Body Font"
                                            language="englishSecondary"
                                            fontFamilyName="EnglishSecondary"
                                            previewText="Secondary System Text"
                                            currentFont={state.customFonts?.englishSecondary}
                                            onSave={(f) => handleUpdateCustomFont('englishSecondary', f)}
                                        />
                                        <LanguageFontCard 
                                            title="Malayalam Global"
                                            subtitle="Native Script Font"
                                            language="malayalam"
                                            previewText="മലയാളം ഫോണ്ട് പ്രിവ്യൂ"
                                            currentFont={state.customFonts?.malayalam}
                                            onSave={(f) => handleUpdateCustomFont('malayalam', f)}
                                        />
                                        <LanguageFontCard 
                                            title="Arabic Global"
                                            subtitle="Directional Script Font"
                                            language="arabic"
                                            previewText="معاينة خط اللغة العربية"
                                            currentFont={state.customFonts?.arabic}
                                            onSave={(f) => handleUpdateCustomFont('arabic', f)}
                                        />
                                    </div>

                                    {/* Extended Type Library */}
                                    <div className="pt-8 border-t border-zinc-100 dark:border-zinc-800">
                                        <div className="flex items-center justify-between mb-6">
                                            <div>
                                                <h4 className="text-sm font-black uppercase tracking-widest text-amazio-primary dark:text-rose-500">Extended Type Library</h4>
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider mt-1">Supplementary fonts for Creative Studio and Reports.</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <input 
                                                    type="text" 
                                                    value={newFontName} 
                                                    onChange={e => setNewFontName(e.target.value)} 
                                                    placeholder="New Font Name..."
                                                    className="px-4 py-2 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-bold outline-none"
                                                />
                                                <button 
                                                    onClick={() => fontUploadInputRef.current?.click()}
                                                    disabled={!newFontName.trim()}
                                                    className={`p-2.5 rounded-xl transition-all ${newFontName.trim() ? 'bg-indigo-600 text-white shadow-lg' : 'bg-zinc-100 text-zinc-300'}`}
                                                >
                                                    <Upload size={18}/>
                                                </button>
                                                <input type="file" ref={fontUploadInputRef} className="hidden" accept=".ttf,.otf,.woff,.woff2" onChange={handleAddGenericFont} />
                                            </div>
                                        </div>
                                        
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                            {(state.generalCustomFonts || []).map(font => (
                                                <div key={font.id} className="p-4 bg-zinc-50/50 dark:bg-black/20 rounded-[1.5rem] border border-zinc-100 dark:border-zinc-800 group relative">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <span className="text-[9px] font-black uppercase text-indigo-500 tracking-widest truncate max-w-[120px]">{font.family}</span>
                                                        <button onClick={() => handleDeleteGenericFont(font.id)} className="p-1.5 text-zinc-400 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={14}/></button>
                                                    </div>
                                                    <p className="text-center py-2 text-xl truncate" style={{ fontFamily: `'${font.family}', sans-serif` }}>{font.family}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* 2. Presentation & Live Data */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <Card title="Live Presentation (Projector)">
                                <div className="space-y-4">
                                    <ToggleItem 
                                        label="Enable Leaderboard Slide" 
                                        isChecked={state.settings.projector?.showLeaderboard !== false} 
                                        onChange={(v) => handleProjectorUpdate({ showLeaderboard: v })} 
                                    />
                                    <ToggleItem 
                                        label="Enable Results Slide" 
                                        isChecked={state.settings.projector?.showResults !== false} 
                                        onChange={(v) => handleProjectorUpdate({ showResults: v })} 
                                    />
                                    <ToggleItem 
                                        label="Enable Timeline Slide" 
                                        isChecked={state.settings.projector?.showUpcoming !== false} 
                                        onChange={(v) => handleProjectorUpdate({ showUpcoming: v })} 
                                    />
                                    <div className="pt-4 grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-1.5 block">Rotation speed (ms)</label>
                                            <input 
                                                type="number" 
                                                step="1000"
                                                value={state.settings.projector?.rotationSpeed || 12000}
                                                onChange={e => handleProjectorUpdate({ rotationSpeed: +e.target.value })}
                                                className="w-full p-3 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-black tabular-nums"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mb-1.5 block">History limit</label>
                                            <input 
                                                type="number" 
                                                value={state.settings.projector?.resultsLimit || 3}
                                                onChange={e => handleProjectorUpdate({ resultsLimit: +e.target.value })}
                                                className="w-full p-3 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-black tabular-nums"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </Card>

                            <Card title="Document Print Defaults">
                                <div className="space-y-4">
                                    <div className="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl mb-4">
                                        <div className="flex items-center gap-3">
                                            <Printer size={20} className="text-indigo-500" />
                                            <p className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">Default reporting state</p>
                                        </div>
                                    </div>
                                    <ToggleItem 
                                        label="Show Branding Header by Default" 
                                        isChecked={state.settings.reportSettings?.defaultShowHeader !== false} 
                                        onChange={(v) => handleReportDefaultUpdate({ defaultShowHeader: v })} 
                                    />
                                    <ToggleItem 
                                        label="Show System Footer by Default" 
                                        isChecked={state.settings.reportSettings?.defaultShowFooter !== false} 
                                        onChange={(v) => handleReportDefaultUpdate({ defaultShowFooter: v })} 
                                    />
                                    <p className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest mt-2 px-1">These settings affect the initial state of the Reports page toggles.</p>
                                </div>
                            </Card>
                        </div>

                        {/* 3. Global Interface & Experience */}
                        <div className="grid grid-cols-1">
                            <Card title="Interface UX & Navigation">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div className="space-y-4">
                                        <SectionTitle title="Mobile Navigation" color="emerald" />
                                        <div className="p-6 bg-zinc-50 dark:bg-black/20 border border-zinc-100 dark:border-zinc-800 rounded-[2rem]">
                                            <ToggleItem 
                                                label="Floating Quick-Access Rail" 
                                                isChecked={state.settings.enableFloatingNav === true} 
                                                onChange={e => updateSettings({ enableFloatingNav: e })} 
                                            />
                                            <div className="mt-4 flex items-center justify-between p-4 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Sidebar anchor mode</span>
                                                <div className="flex bg-zinc-100 dark:bg-black/40 p-1 rounded-xl">
                                                    <button onClick={() => updateSettings({ mobileSidebarMode: 'floating' })} className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${state.settings.mobileSidebarMode === 'floating' ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm' : 'text-zinc-400'}`}>Overlay</button>
                                                    <button onClick={() => updateSettings({ mobileSidebarMode: 'sticky' })} className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${state.settings.mobileSidebarMode === 'sticky' ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm' : 'text-zinc-400'}`}>Pinned</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <SectionTitle title="Schedule Density" color="purple" />
                                        <div className="p-6 bg-zinc-50 dark:bg-black/20 border border-zinc-100 dark:border-zinc-800 rounded-[2rem]">
                                            <div className="flex items-center justify-between p-4 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                                                <span className="text-xs font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-300">Display Priority</span>
                                                <div className="flex bg-zinc-100 dark:bg-black/40 p-1 rounded-xl">
                                                    <button onClick={() => updateSettings({ scheduleDisplayPriority: 'TIME_FIRST' })} className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${state.settings.scheduleDisplayPriority === 'TIME_FIRST' ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm' : 'text-zinc-400'}`}>Clock</button>
                                                    <button onClick={() => updateSettings({ scheduleDisplayPriority: 'DATE_FIRST' })} className={`px-4 py-2 rounded-lg text-[9px] font-black uppercase transition-all ${state.settings.scheduleDisplayPriority === 'DATE_FIRST' ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm' : 'text-zinc-400'}`}>Calendar</button>
                                                </div>
                                            </div>
                                            <p className="mt-4 text-[9px] text-zinc-500 font-bold uppercase tracking-widest leading-relaxed">Adjust which temporal element takes visual precedence on the Stage Timeline cards.</p>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>
                );
            case 'users':
                return (
                    <div className="space-y-10 animate-in slide-in-from-bottom duration-500">
                        {/* Registry Card */}
                        <Card title="Authorized Access Registry" action={
                            <button 
                                onClick={() => { setEditingUser(undefined); setIsUserModalOpen(true); }}
                                className="px-4 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-medium shadow-xs active:scale-95 transition-all flex items-center gap-1.5"
                            >
                                <Plus size={14} strokeWidth={2.5}/> Add Operator
                            </button>
                        }>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-[#FAF8F6] dark:bg-zinc-900 border-b border-[#EAE4DD] dark:border-zinc-800 text-xs font-semibold text-[#6B645E] dark:text-zinc-400">
                                        <tr>
                                            <th className="px-5 py-3.5">Account Handle</th>
                                            <th className="px-5 py-3.5">Role Priority</th>
                                            <th className="px-5 py-3.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#F2EDE7] dark:divide-white/5">
                                        {(state.users || []).map(u => {
                                            const isAdminUser = u.username.trim().toLowerCase() === 'admin' || u.role === UserRole.ADMIN;
                                            const isManagerUser = !isAdminUser && (u.role === UserRole.MANAGER || (u.role as string) === 'Manager');

                                            const roleStyle = isAdminUser 
                                                ? 'bg-[#EEF4FF] text-[#385596] border border-[#D4E2F7] dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900/40'
                                                : isManagerUser
                                                ? 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-900/40'
                                                : u.role === UserRole.JUDGE
                                                ? 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800/40'
                                                : u.role === UserRole.TEAM_LEADER
                                                ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/40'
                                                : 'bg-stone-100 text-stone-700 border border-stone-200 dark:bg-zinc-800 dark:text-zinc-300';

                                            const displayRole = isAdminUser ? 'Admin' : (isManagerUser ? 'Manager' : u.role);
                                            const displayUsername = isAdminUser ? 'Admin' : u.username;

                                            return (
                                                <tr key={u.id} className="group hover:bg-[#FAF8F6] dark:hover:bg-white/[0.02] transition-colors">
                                                    <td className="px-5 py-3.5 font-medium text-sm text-[#1C1917] dark:text-zinc-200">{displayUsername}</td>
                                                    <td className="px-5 py-3.5">
                                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${roleStyle}`}>
                                                            {displayRole}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        {(() => {
                                                            const isCurrentAdmin = currentUser?.username?.trim().toLowerCase() === 'admin';
                                                            const canEditTarget = isCurrentAdmin || (!isAdminUser && !isManagerUser);
                                                            const editTitle = !canEditTarget
                                                                ? "Only the Admin can edit Manager accounts"
                                                                : protectedEdits.operators
                                                                ? "Admin access code required to edit operator"
                                                                : "Edit operator";
                                                            const deleteTitle = !canEditTarget
                                                                ? "Only the Admin can delete Manager accounts"
                                                                : (isAdminUser || isManagerUser)
                                                                ? "Admin access code required to delete"
                                                                : "Delete operator";

                                                            return (
                                                                <div className="flex justify-end gap-1.5 opacity-70 group-hover:opacity-100 transition-opacity">
                                                                    <button 
                                                                        onClick={() => handleEditUserClick(u)} 
                                                                        title={editTitle}
                                                                        className={`p-2 rounded-full transition-colors ${!canEditTarget ? 'text-stone-300 dark:text-zinc-600 hover:text-stone-400' : 'text-stone-400 hover:text-[#385596] hover:bg-stone-100 dark:hover:bg-white/5'}`}
                                                                    >
                                                                        <Edit2 size={15}/>
                                                                    </button>
                                                                    <button 
                                                                        onClick={() => handleDeleteUserClick(u)} 
                                                                        title={deleteTitle}
                                                                        className={`p-2 rounded-full transition-colors ${!canEditTarget ? 'text-stone-300 dark:text-zinc-600 hover:text-stone-400' : 'text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30'}`}
                                                                    >
                                                                        <Trash2 size={15}/>
                                                                    </button>
                                                                </div>
                                                            );
                                                        })()}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {state.users.length === 0 && (
                                            <tr>
                                                <td colSpan={3} className="px-6 py-8 text-center text-xs font-medium text-[#78716C]">No operators configured</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </Card>

                        {/* Scope Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {[UserRole.TEAM_LEADER, UserRole.THIRD_PARTY, UserRole.JUDGE].map(role => {
                                const permissions = state.permissions[role] || [];
                                const allTabs = Object.values(TABS);
                                
                                return (
                                    <div key={role} className="bg-white dark:bg-[#121412] border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl p-6 shadow-soft-card flex flex-col h-full">
                                        <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#F2EDE7] dark:border-zinc-800">
                                            <h4 className="text-amazio-primary dark:text-rose-500 font-bold font-serif text-lg tracking-tight capitalize">{role.replace('_', ' ')} Scopes</h4>
                                        </div>
                                        
                                        <div className="flex-grow space-y-2 overflow-y-auto custom-scrollbar max-h-[400px] pr-1">
                                            {allTabs.map(tab => {
                                                const isChecked = permissions.includes(tab);
                                                return (
                                                    <ScopeItem 
                                                        key={tab} 
                                                        label={tab} 
                                                        isChecked={isChecked} 
                                                        onChange={() => handlePermissionChange(role, tab, !isChecked)} 
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Admin Access Code */}
                        <Card 
                            title="Admin Access Code" 
                            action={
                                currentUser?.username?.trim().toLowerCase() !== 'admin' ? null : (
                                    isAdminCodeEditUnlocked ? (
                                        <button 
                                            type="button"
                                            onClick={() => { setIsAdminCodeEditUnlocked(false); setNewAdminCode(''); setConfirmAdminCode(''); setAdminCodeError(''); }}
                                            className="px-4 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs"
                                        >
                                            <Check size={13}/> Done
                                        </button>
                                    ) : (
                                        <button 
                                            type="button"
                                            onClick={() => { setAdminCodeError(''); setAdminVerifyModal({ mode: 'edit-access-code' }); }}
                                            className="px-4 py-2 bg-[#EEF4FF] hover:bg-[#E0EBFF] dark:bg-[#385596]/25 dark:hover:bg-[#385596]/40 text-[#385596] dark:text-blue-300 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5"
                                        >
                                            <Edit2 size={13}/> Edit
                                        </button>
                                    )
                                )
                            }
                        >
                            {isAdminCodeEditUnlocked ? (
                                <form onSubmit={handleSaveAdminCode} className="space-y-4">
                                    <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EEF4FF]/70 dark:bg-blue-950/30 border border-[#D4E2F7] dark:border-blue-900/40 text-xs font-medium text-[#385596] dark:text-blue-300">
                                        <ShieldCheck size={15} className="shrink-0" />
                                        <span>Unlocked — you can update the Admin Access Code or turn protection switches on/off below.</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label htmlFor="new-admin-access-code" className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">New Admin Access Code</label>
                                            <div className="relative">
                                                <input
                                                    id="new-admin-access-code"
                                                    type={showNewAdminCode ? 'text' : 'password'}
                                                    value={newAdminCode}
                                                    onChange={e => { setNewAdminCode(e.target.value); if (adminCodeError) setAdminCodeError(''); }}
                                                    placeholder="Enter new access code"
                                                    className="w-full pl-4 pr-10 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewAdminCode(v => !v)}
                                                    aria-label={showNewAdminCode ? 'Hide code' : 'Show code'}
                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#1C1917] dark:hover:text-zinc-200 transition-colors"
                                                >
                                                    {showNewAdminCode ? <EyeOff size={16} /> : <Eye size={16} />}
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="confirm-admin-access-code" className="block text-[13px] font-semibold text-[#292524] dark:text-zinc-200 mb-1.5">Confirm Access Code</label>
                                            <input
                                                id="confirm-admin-access-code"
                                                type={showNewAdminCode ? 'text' : 'password'}
                                                value={confirmAdminCode}
                                                onChange={e => { setConfirmAdminCode(e.target.value); if (adminCodeError) setAdminCodeError(''); }}
                                                placeholder="Re-enter new access code"
                                                className="w-full px-4 py-2.5 rounded-full bg-white dark:bg-black/20 border border-[#E4DDD5] dark:border-zinc-800 text-sm font-medium outline-none focus:bg-[#EEF4FF]/60 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all"
                                            />
                                        </div>
                                    </div>
                                    {adminCodeError && (
                                        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 text-xs font-medium text-amazio-primary dark:text-rose-400">
                                            <AlertTriangle size={14} className="shrink-0" />
                                            <span>{adminCodeError}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-end gap-2.5 pt-1">
                                        <button
                                            type="submit"
                                            disabled={isSavingAdminCode}
                                            className="px-5 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            <Save size={14} /> {isSavingAdminCode ? 'Saving...' : 'Save New Code'}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-start gap-3.5">
                                        <div className="w-10 h-10 rounded-xl bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 flex items-center justify-center text-[#385596] dark:text-blue-400 shrink-0">
                                            <KeyRound size={18} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2.5">
                                                <span className="text-sm font-semibold text-[#1C1917] dark:text-zinc-100 tracking-widest select-none">••••••••</span>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                    <Lock size={10} /> Locked
                                                </span>
                                            </div>
                                            <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1">
                                                Required when deleting Manager operators or protected sections. Click Edit and enter the access code to change the code or protection switches.
                                            </p>
                                        </div>
                                    </div>
                                    {adminCodeSavedBanner && (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                                            <CheckCircle2 size={14} /> Access code updated
                                        </span>
                                    )}
                                </div>
                            )}

                            <div className="mt-6 pt-5 border-t border-[#F2EDE7] dark:border-zinc-800/80 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h4 className="text-sm font-semibold text-[#1C1917] dark:text-zinc-100">Require Admin Access Code for Settings Edits</h4>
                                        <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">
                                            {isAdminCodeEditUnlocked ? 'Turn protection on or off for Edit buttons across the Settings page.' : 'Click Edit above and enter the admin access code to turn these options on or off.'}
                                        </p>
                                    </div>
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/30 border border-[#D4E2F7] dark:border-blue-900/40 text-[11px] font-semibold text-[#385596] dark:text-blue-300 tabular-nums">
                                        {protectedEditsCount} of {PROTECTED_EDIT_OPTIONS.length} Enabled
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {PROTECTED_EDIT_OPTIONS.map(opt => (
                                        <ToggleItem
                                            key={opt.key}
                                            label={opt.label}
                                            subtitle={opt.subtitle}
                                            isChecked={!!protectedEdits[opt.key]}
                                            disabled={!isAdminCodeEditUnlocked}
                                            onChange={checked => handleToggleProtectedEdit(opt.key, checked)}
                                        />
                                    ))}
                                </div>
                            </div>
                        </Card>
                    </div>
                );
            case 'instructions':
                return (
                    <div className="space-y-10 animate-in slide-in-from-top-4 duration-500 pb-12">
                        {/* General Master Instructions Section */}
                        <div className="group relative flex flex-col h-full bg-white dark:bg-[#121412] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
                            <div className="px-6 py-4 border-b border-[#F2EDE7] dark:border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] dark:bg-blue-950/30 text-[#385596] dark:text-blue-400 flex items-center justify-center border border-[#D4E2F7] dark:border-blue-900/30">
                                        <Sparkles size={18} strokeWidth={2} />
                                    </div>
                                    <div>
                                        <h4 className="text-base font-bold font-serif text-amazio-primary dark:text-rose-500">General Festival Instructions</h4>
                                        <p className="text-xs text-[#6B645E] dark:text-zinc-400">Global system broadcast message</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                                    <span className="text-xs font-medium hidden sm:inline">Active</span>
                                    <CheckCircle2 size={16} />
                                </div>
                            </div>
                            <div className="p-6">
                                <textarea 
                                    rows={5} 
                                    value={state.settings.generalInstructions || ''} 
                                    onChange={e => updateSettings({ generalInstructions: e.target.value })} 
                                    className="w-full p-4 bg-[#FAF8F6] dark:bg-black/40 border border-[#E4DDD5] dark:border-zinc-800 rounded-2xl text-sm font-medium text-[#1C1917] dark:text-zinc-100 outline-none focus:bg-white focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all placeholder:text-[#8E857E] resize-none"
                                    placeholder="Enter global rules, welcome messages, and master announcements here..."
                                />
                            </div>
                            <div className="px-6 py-3 bg-[#FAF8F6] dark:bg-black/10 flex items-center justify-between border-t border-[#F2EDE7] dark:border-white/5">
                                <span className="text-xs font-medium text-[#78716C] flex items-center gap-1.5"><Shield size={12}/> Persistent Global Meta</span>
                                <div className="flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Live Sync</span>
                                </div>
                            </div>
                        </div>

                        <div className="pt-2">
                            <SectionTitle title="Page-Specific Instructions" icon={BookText} />
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                {Object.values(TABS).map(tab => {
                                    const Icon = TAB_ICON_MAP[tab] || Info;
                                    return (
                                        <div key={tab} className="group flex flex-col h-full bg-white dark:bg-[#121412] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
                                            <div className="px-6 py-4 border-b border-[#F2EDE7] dark:border-white/5 flex items-center gap-3.5">
                                                <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] dark:bg-blue-950/30 text-[#385596] dark:text-blue-400 border border-[#D4E2F7] dark:border-blue-900/30 flex items-center justify-center">
                                                    <Icon size={18} strokeWidth={2} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h4 className="text-sm font-semibold text-[#1C1917] dark:text-white truncate">
                                                        {TAB_DISPLAY_NAMES[tab] || tab}
                                                    </h4>
                                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400">Contextual guide</p>
                                                </div>
                                            </div>
                                            <div className="p-5">
                                                <textarea 
                                                    rows={3} 
                                                    value={state.instructions[tab] || ''} 
                                                    onChange={e => updateInstruction({page: tab, text: e.target.value})} 
                                                    className="w-full p-3.5 bg-[#FAF8F6] dark:bg-black/40 border border-[#E4DDD5] dark:border-zinc-800 rounded-2xl text-sm font-medium text-[#1C1917] dark:text-zinc-100 outline-none focus:bg-white focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all placeholder:text-[#8E857E] resize-none"
                                                    placeholder={`Type directions for the ${TAB_DISPLAY_NAMES[tab] || tab} page here...`}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                );
            case 'data':
                return (
                    <div className="space-y-8 animate-in zoom-in-95 duration-500 pb-12">
                        {/* Information Header */}
                        <div className="p-5 rounded-2xl bg-[#EEF4FF] dark:bg-blue-950/20 border border-[#D4E2F7] dark:border-blue-900/50 flex items-start gap-3.5">
                            <ShieldCheck size={22} className="text-[#385596] dark:text-blue-400 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="text-sm font-semibold text-[#1E3A6E] dark:text-blue-200">Operational Continuity</h4>
                                <p className="text-xs text-[#334E80] dark:text-blue-300 mt-1 leading-relaxed">Manage system states and portability. These operations affect the entire dataset including users, scores, and media registry.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Export Section */}
                            <div className="group relative flex flex-col h-full bg-white dark:bg-[#121412] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
                                <div className="p-6 pb-4">
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-5">
                                        <FileDown size={24} />
                                    </div>
                                    <h3 className="text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">Programme Snapshot</h3>
                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-2 leading-relaxed">Generate an isolated JSON backup archive containing only <strong>{activeProgramme?.name || 'the active programme'}</strong>.</p>
                                </div>
                                <div className="p-6 pt-2 mt-auto">
                                    <button 
                                        disabled={!hasActionPermission('export')}
                                        onClick={() => activeProgrammeId ? exportProgrammeJson(activeProgrammeId) : backupData()}
                                        className="w-full py-2.5 px-5 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full font-medium text-xs shadow-xs active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                                    >
                                        <Download size={15}/> Export Programme JSON
                                    </button>
                                </div>
                            </div>

                            {/* Restore Section */}
                            <div className="group relative flex flex-col h-full bg-white dark:bg-[#121412] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
                                <div className="p-6 pb-4">
                                    <div className="w-12 h-12 rounded-xl bg-[#EEF4FF] dark:bg-blue-900/20 border border-[#D4E2F7] dark:border-blue-800/40 flex items-center justify-center text-[#385596] dark:text-blue-400 mb-5">
                                        <RefreshCw size={22} />
                                    </div>
                                    <h3 className="text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">Programme Restore</h3>
                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-2 leading-relaxed">Restore data for <strong>{activeProgramme?.name || 'this programme'}</strong> from a backup file. Cross-programme files are blocked.</p>
                                </div>
                                <div className="p-6 pt-2 mt-auto">
                                    <input 
                                        type="file" 
                                        ref={restoreInputRef} 
                                        className="hidden" 
                                        accept=".json" 
                                        onChange={async e => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            if (activeProgrammeId) {
                                                const res = await importProgrammeJson(activeProgrammeId, file);
                                                setProgResetStatus(res.ok ? `Restored backup into "${activeProgramme?.name}". A pre-restore snapshot was saved automatically.` : (res.error || 'Import rejected.'));
                                            } else {
                                                restoreData(file);
                                            }
                                            e.target.value = '';
                                        }}
                                    />
                                    <button 
                                        disabled={isReadOnlyPreview || !hasActionPermission('manage')}
                                        onClick={() => (restoreInputRef.current as any)?.click()}
                                        className="w-full py-2.5 px-5 border border-[#C7D8F5] dark:border-blue-900/40 bg-[#EEF4FF] dark:bg-blue-950/20 text-[#385596] dark:text-blue-300 rounded-full font-medium text-xs hover:bg-[#E1ECFF] dark:hover:bg-blue-900/30 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                                    >
                                        <Upload size={15}/> Upload Programme Backup
                                    </button>
                                </div>
                            </div>

                            {/* Programme-Scoped Reset Section */}
                            <div className="group relative flex flex-col h-full bg-white dark:bg-[#121412] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
                                <div className="p-6 pb-4">
                                    <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-5">
                                        <Trash2 size={22} />
                                    </div>
                                    <h3 className="text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">Reset Active Programme</h3>
                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-2 leading-relaxed">
                                        Reset only records inside <strong>{activeProgramme?.name || 'this programme'}</strong>. Automatically saves a recoverable Trash backup and never deletes users or other programmes.
                                    </p>
                                </div>
                                <div className="p-6 pt-2 mt-auto">
                                    <button 
                                        disabled={isReadOnlyPreview || !hasActionPermission('delete')}
                                        onClick={() => { setProgResetConfirmName(''); setShowProgResetModal(true); }}
                                        className="w-full py-2.5 px-5 bg-rose-600 text-white rounded-full font-medium text-xs shadow-xs hover:bg-rose-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                                    >
                                        <ShieldAlert size={15}/> Reset Programme Data
                                    </button>
                                </div>
                            </div>
                        </div>

                        {progResetStatus && (
                            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 text-center">
                                {progResetStatus}
                            </div>
                        )}

                        {/* Safety Disclaimer */}
                        <div className="flex items-center justify-center gap-2 py-2">
                            <AlertTriangle size={14} className="text-amber-500" />
                            <span className="text-xs font-medium text-[#78716C]">Isolation Guarantee: Programme-scoped resets preserve global user accounts and all other managers' programmes.</span>
                        </div>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="space-y-6 pb-24 animate-in fade-in duration-500">
            <div className="flex flex-col gap-2">
                <div className="hidden md:flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-3xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight leading-tight">Settings & Administration</h2>
                        <p className="text-sm text-[#6B645E] dark:text-zinc-400 mt-1">Manage festival configuration, branding, access controls, and data continuity.</p>
                    </div>
                </div>
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                {renderTabContent()}
            </div>

            <UserFormModal 
                isOpen={isUserModalOpen}
                onClose={() => setIsUserModalOpen(false)}
                onSave={handleSaveUser}
                editingUser={editingUser}
                teams={state.teams}
                judges={state.judges}
            />

            <AdminVerifyModal
                isOpen={adminVerifyModal !== null}
                title={
                    adminVerifyModal?.mode === 'delete-manager'
                        ? 'Authorize Manager Removal'
                        : adminVerifyModal?.mode === 'unlock-edit'
                        ? 'Authorize Settings Edit'
                        : 'Verify Admin Access Code'
                }
                description={
                    adminVerifyModal?.mode === 'delete-manager'
                        ? `Enter the admin access code to delete Manager operator "${adminVerifyModal.user.username}".`
                        : adminVerifyModal?.mode === 'unlock-edit'
                        ? `Enter the admin access code to unlock editing for ${adminVerifyModal.label}.`
                        : 'Enter your current admin access code to unlock editing.'
                }
                confirmLabel={adminVerifyModal?.mode === 'delete-manager' ? 'Verify & Delete' : 'Unlock Edit'}
                confirmTone={adminVerifyModal?.mode === 'delete-manager' ? 'danger' : 'brand'}
                expectedCode={expectedAdminCode}
                onClose={() => setAdminVerifyModal(null)}
                onVerified={async () => {
                    if (!adminVerifyModal) return;
                    if (adminVerifyModal.mode === 'delete-manager') {
                        await deleteUser(adminVerifyModal.user.id);
                    } else if (adminVerifyModal.mode === 'unlock-edit') {
                        switch (adminVerifyModal.editKey) {
                            case 'institutionCore': setIsEditingInst(true); break;
                            case 'eventBranding': setIsEditingOrg(true); break;
                            case 'homePage': setIsEditingHome(true); break;
                            case 'festivalEditions': if (adminVerifyModal.edition) openEditEditionDirect(adminVerifyModal.edition); break;
                            case 'operators': if (adminVerifyModal.user) { setEditingUser(adminVerifyModal.user); setIsUserModalOpen(true); } break;
                        }
                    } else {
                        setNewAdminCode('');
                        setConfirmAdminCode('');
                        setShowNewAdminCode(false);
                        setAdminCodeError('');
                        setIsAdminCodeEditUnlocked(true);
                    }
                }}
            />

            {/* Add New Festival Edition Modal */}
            {isAddEditionModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#151816] rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/40">
                                    <Layers size={20} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black font-serif text-amazio-primary dark:text-rose-500 uppercase tracking-tight">
                                        Add New Festival Edition
                                    </h3>
                                    <p className="text-xs text-zinc-400">Initialize a new, isolated year/season environment.</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsAddEditionModalOpen(false)}
                                disabled={isCreatingEdition}
                                className="p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/5 transition-all"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateEditionSubmit} className="p-6 space-y-5">
                            {/* Live Badge Preview Card */}
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/30 dark:to-purple-950/20 border border-indigo-100 dark:border-indigo-900/30 space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-indigo-500 block">Preview</span>
                                <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider">
                                        Edition {toRoman(newEditionForm.editionNumber || 1)} ({newEditionForm.editionNumber || 1})
                                    </span>
                                    <span className="text-xs font-bold text-zinc-400">· {newEditionForm.year || '2027'}</span>
                                </div>
                                <h4 className="text-sm font-bold text-amazio-primary dark:text-white truncate">
                                    {newEditionForm.name || 'Untitled Festival Edition'}
                                </h4>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                        Edition Number *
                                    </label>
                                    <input 
                                        type="number"
                                        min="1"
                                        required
                                        value={newEditionForm.editionNumber}
                                        onChange={e => setNewEditionForm({...newEditionForm, editionNumber: parseInt(e.target.value) || 1})}
                                        placeholder="e.g. 2"
                                        className="w-full p-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/40 transition-all"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                        Festival Year *
                                    </label>
                                    <input 
                                        type="text"
                                        required
                                        value={newEditionForm.year}
                                        onChange={e => setNewEditionForm({...newEditionForm, year: e.target.value})}
                                        placeholder="e.g. 2027"
                                        className="w-full p-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/40 transition-all"
                                    />
                                    {/* Quick Year Presets */}
                                    <div className="flex items-center gap-1.5 mt-2">
                                        {['2026', '2027', '2028', '2029'].map(yr => (
                                            <button
                                                key={yr}
                                                type="button"
                                                onClick={() => setNewEditionForm({...newEditionForm, year: yr})}
                                                className={`px-2 py-0.5 rounded text-[9px] font-bold transition-all ${
                                                    newEditionForm.year === yr 
                                                        ? 'bg-indigo-600 text-white' 
                                                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                                                }`}
                                            >
                                                {yr}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                    Edition Name *
                                </label>
                                <input 
                                    type="text"
                                    required
                                    value={newEditionForm.name}
                                    onChange={e => setNewEditionForm({...newEditionForm, name: e.target.value})}
                                    placeholder="e.g. Amazio Arts Fest 2027"
                                    className="w-full p-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/40 transition-all"
                                />
                            </div>

                            <div className="p-4 bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-2xl space-y-3">
                                <label className="flex items-start gap-3 cursor-pointer select-none">
                                    <input 
                                        type="checkbox"
                                        checked={newEditionForm.copyStructure}
                                        onChange={e => setNewEditionForm({...newEditionForm, copyStructure: e.target.checked})}
                                        className="mt-1 w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                                    />
                                    <div>
                                        <span className="text-xs font-black text-indigo-900 dark:text-indigo-200 block">
                                            Pre-load Structural Master Data
                                        </span>
                                        <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300/70 block leading-relaxed mt-0.5">
                                            Copies categories, teams, programme items, and grade points from current workspace to save initial setup time.
                                        </span>
                                    </div>
                                </label>
                                
                                <div className="p-3 bg-white/80 dark:bg-black/40 rounded-xl border border-indigo-100 dark:border-indigo-900/30 text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">
                                    <strong className="text-indigo-600 dark:text-indigo-400">Data Isolation Guarantee:</strong> Individual participant entries, marks, scores, tabulation ledger, and final results will ALWAYS start clean (0 points) for complete season isolation.
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button 
                                    type="button"
                                    disabled={isCreatingEdition}
                                    onClick={() => setIsAddEditionModalOpen(false)}
                                    className="px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 transition-all"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    disabled={isCreatingEdition}
                                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-xl shadow-indigo-600/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
                                >
                                    {isCreatingEdition ? (
                                        <>
                                            <RefreshCw size={14} className="animate-spin" />
                                            <span>Creating Edition...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={14} strokeWidth={3} />
                                            <span>Create Edition & Activate</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Festival Edition Modal */}
            {isEditEditionModalOpen && editingEditionTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#151816] rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/40">
                                    <Edit2 size={20} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black font-serif text-amazio-primary dark:text-rose-500 uppercase tracking-tight">
                                        Edit Festival Edition
                                    </h3>
                                    <p className="text-xs text-zinc-400">Update naming, festival year, or archive status.</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => { setIsEditEditionModalOpen(false); setEditingEditionTarget(null); }}
                                disabled={isUpdatingEdition}
                                className="p-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/5 transition-all"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateEditionSubmit} className="p-6 space-y-5">
                            {/* Live Badge Preview Card */}
                            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/30 dark:to-purple-950/20 border border-indigo-100 dark:border-indigo-900/30 space-y-2">
                                <span className="text-[9px] font-black uppercase tracking-widest text-indigo-500 block">Preview</span>
                                <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider">
                                        Edition {toRoman(editingEditionTarget.editionNumber)} ({editingEditionTarget.editionNumber})
                                    </span>
                                    <span className="text-xs font-bold text-zinc-400">· {editEditionForm.year}</span>
                                    {editEditionForm.isArchived && (
                                        <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[9px] font-bold border border-amber-500/20">
                                            Archived
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-sm font-bold text-amazio-primary dark:text-white truncate">
                                    {editEditionForm.name || 'Untitled Edition'}
                                </h4>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                        Edition Number
                                    </label>
                                    <input 
                                        type="text"
                                        disabled
                                        value={`Edition ${editingEditionTarget.editionNumber} (${toRoman(editingEditionTarget.editionNumber)})`}
                                        className="w-full p-3.5 bg-zinc-100 dark:bg-black/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold text-zinc-400 outline-none cursor-not-allowed"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                        Festival Year *
                                    </label>
                                    <input 
                                        type="text"
                                        required
                                        value={editEditionForm.year}
                                        onChange={e => setEditEditionForm({...editEditionForm, year: e.target.value})}
                                        placeholder="e.g. 2026"
                                        className="w-full p-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/40 transition-all"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 ml-1">
                                    Edition Official Name *
                                </label>
                                <input 
                                    type="text"
                                    required
                                    value={editEditionForm.name}
                                    onChange={e => setEditEditionForm({...editEditionForm, name: e.target.value})}
                                    placeholder="e.g. Amazio Knowledge Fest 2026"
                                    className="w-full p-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/40 transition-all"
                                />
                            </div>

                            <div className="p-4 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
                                <label className="flex items-start gap-3 cursor-pointer select-none">
                                    <input 
                                        type="checkbox"
                                        checked={editEditionForm.isArchived}
                                        onChange={e => setEditEditionForm({...editEditionForm, isArchived: e.target.checked})}
                                        className="mt-1 w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                                    />
                                    <div>
                                        <span className="text-xs font-bold text-amazio-primary dark:text-zinc-200 block">
                                            Mark as Archived Historical Season
                                        </span>
                                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block leading-relaxed mt-0.5">
                                            Indicates that this festival edition is concluded and preserved for recordkeeping and historical comparison.
                                        </span>
                                    </div>
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button 
                                    type="button"
                                    disabled={isUpdatingEdition}
                                    onClick={() => { setIsEditEditionModalOpen(false); setEditingEditionTarget(null); }}
                                    className="px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 transition-all"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    disabled={isUpdatingEdition}
                                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-xl shadow-indigo-600/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
                                >
                                    {isUpdatingEdition ? (
                                        <>
                                            <RefreshCw size={14} className="animate-spin" />
                                            <span>Saving Changes...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Save size={14} strokeWidth={3} />
                                            <span>Save Changes</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Programme-Scoped Reset Confirmation Modal */}
            {showProgResetModal && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-rose-200 dark:border-rose-900/60 p-6 shadow-2xl space-y-4">
                        <h3 className="text-lg font-bold text-rose-600 dark:text-rose-400">
                            Confirm Reset: {activeProgramme?.name || 'Active Programme'}
                        </h3>
                        <p className="text-xs text-[#57534E] dark:text-zinc-300 leading-relaxed">
                            This resets only records belonging to <strong>{activeProgramme?.name || 'the active programme'}</strong>. A recoverable Trash backup snapshot will be archived automatically before clearing, and global user accounts or other programmes remain completely untouched.
                        </p>
                        <div>
                            <label className="block text-[11px] font-semibold text-[#44403C] dark:text-zinc-300 mb-1">
                                Type exact programme name to confirm: <span className="font-mono text-rose-600">{activeProgramme?.name}</span>
                            </label>
                            <input
                                type="text"
                                value={progResetConfirmName}
                                onChange={e => setProgResetConfirmName(e.target.value)}
                                placeholder={activeProgramme?.name || ''}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-sm outline-none focus:border-rose-500"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowProgResetModal(false)}
                                className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isResettingProg || !activeProgrammeId || progResetConfirmName.trim() !== (activeProgramme?.name || '').trim()}
                                onClick={async () => {
                                    if (!activeProgrammeId) return;
                                    setIsResettingProg(true);
                                    try {
                                        const res = await resetProgrammeData(activeProgrammeId, progResetConfirmName.trim());
                                        if (res.ok) {
                                            setShowProgResetModal(false);
                                            setProgResetStatus(`Programme "${activeProgramme?.name}" was reset cleanly. Pre-Reset Trash Backup saved (${res.backupId}).`);
                                        }
                                    } finally {
                                        setIsResettingProg(false);
                                    }
                                }}
                                className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40"
                            >
                                {isResettingProg ? 'Resetting...' : 'Reset Programme'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GeneralSettings;