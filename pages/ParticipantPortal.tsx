import React, { useState, useEffect, useMemo } from 'react';
import { useFirebase } from '../hooks/useFirebase';
import { ItemType, ResultStatus } from '../types';
import { getMilestoneState } from '../constants';
import {
  ArrowLeft, Check, Share2, ShieldCheck, MapPin, Calendar, Trophy, Award, Users, Clock, CheckCircle2, QrCode
} from 'lucide-react';

interface ParticipantPortalProps {
  initialChestNumber?: string;
  onBackToHome?: () => void;
}

const ParticipantPortal: React.FC<ParticipantPortalProps> = ({ initialChestNumber = '', onBackToHome }) => {
  const { state } = useFirebase();
  const [chestInput, setChestInput] = useState(initialChestNumber);
  const [activeSubTab, setActiveSubTab] = useState<'PROGRAMMES' | 'RESULTS' | 'TEAM'>('PROGRAMMES');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (initialChestNumber) setChestInput(initialChestNumber);
  }, [initialChestNumber]);

  useEffect(() => {
    if (!chestInput) {
      const searchParams = new URLSearchParams(window.location.search);
      let found = searchParams.get('chest') || searchParams.get('participant');
      if (!found) {
        const hash = window.location.hash;
        if (hash.includes('chest=')) {
          const m = hash.match(/chest=([^&]+)/);
          if (m) found = decodeURIComponent(m[1]);
        } else if (hash.startsWith('#p/') || hash.startsWith('#participant/')) {
          found = decodeURIComponent(hash.split('/')[1] || '');
        }
      }
      if (found) setChestInput(found);
    }
  }, [chestInput]);

  const participants = state?.participants || [];
  const items = state?.items || [];
  const categories = state?.categories || [];
  const teams = state?.teams || [];
  const results = state?.results || [];
  const schedule = state?.schedule || [];
  const tabulation = state?.tabulation || [];
  const gradePoints = state?.gradePoints;

  const participant = useMemo(() => {
    if (!chestInput) return null;
    const normalized = chestInput.trim().toLowerCase();
    const directMatch = participants.find(
      (p) => (p.chestNumber || '').trim().toLowerCase() === normalized || p.id.toLowerCase() === normalized
    );
    if (directMatch) return directMatch;

    if (/^\d+$/.test(normalized)) {
      const num = parseInt(normalized, 10);
      const numericMatch = participants.find((p) => {
        const pChest = (p.chestNumber || '').trim();
        return /^\d+$/.test(pChest) && parseInt(pChest, 10) === num;
      });
      if (numericMatch) return numericMatch;
    }
    return null;
  }, [participants, chestInput]);

  const team = useMemo(() => (participant && teams.find((t) => t.id === participant.teamId)) || null, [teams, participant]);
  const category = useMemo(() => (participant && categories.find((c) => c.id === participant.categoryId)) || null, [categories, participant]);

  const enrolledItems = useMemo(
    () => (participant ? Array.from(new Set(participant.itemIds || [])).map((id) => items.find((i) => i.id === id)).filter(Boolean) as typeof items : []),
    [items, participant]
  );

  const programmes = useMemo(() => {
    if (!participant) return [];
    return enrolledItems.map((item) => {
      const sched =
        schedule.find((s) => s.itemId === item.id && (s.categoryId === item.categoryId || s.categoryId === participant.categoryId)) ||
        schedule.find((s) => s.itemId === item.id);
      const res = results.find((r) => r.itemId === item.id);
      const tab = tabulation.find((t) => t.itemId === item.id && t.participantId === participant.id);
      const isGroup = item.type === ItemType.GROUP;
      const isLeader = isGroup && (participant.groupLeaderItemIds || []).includes(item.id);
      const isDeclared = res?.status === ResultStatus.DECLARED;
      const isScored = res?.status === ResultStatus.UPLOADED || res?.status === ResultStatus.UPDATED || (!!tab && tab.finalMark !== null);

      let position: number | null = null;
      let gradeName: string | null = null;
      let rankPoints = 0;
      let gradePointsVal = 0;

      if (isDeclared && res) {
        let winner = res.winners.find((w) => w.participantId === participant.id);
        if (!winner && isGroup) {
          const myGroupNum = participant.itemGroups?.[item.id] || 1;
          const groupMemberIds = participants
            .filter(
              (p) =>
                p.teamId === participant.teamId &&
                (p.itemIds || []).includes(item.id) &&
                (p.itemGroups?.[item.id] || 1) === myGroupNum
            )
            .map((p) => p.id);
          winner = res.winners.find((w) => groupMemberIds.includes(w.participantId));
        }

        if (winner) {
          position = winner.position;
          if (position === 1) rankPoints = item.points?.first || 0;
          else if (position === 2) rankPoints = item.points?.second || 0;
          else if (position === 3) rankPoints = item.points?.third || 0;

          if (winner.gradeId) {
            const gradePool = item.type === ItemType.SINGLE ? gradePoints?.single || [] : gradePoints?.group || [];
            const gradeObj = gradePool.find((g) => g.id === winner?.gradeId);
            if (gradeObj) {
              gradeName = gradeObj.name;
              gradePointsVal =
                item.gradePointsOverride && item.gradePointsOverride[gradeObj.id] !== undefined
                  ? item.gradePointsOverride[gradeObj.id]
                  : gradeObj.points || 0;
            }
          }
        }
      }

      return {
        item,
        schedule: sched,
        isGroup,
        isLeader,
        isParticipated: isDeclared || isScored,
        isDeclared,
        isScored,
        position,
        gradeName,
        rankPoints,
        gradePoints: gradePointsVal,
        totalPoints: rankPoints + gradePointsVal,
      };
    });
  }, [participant, enrolledItems, schedule, results, tabulation, gradePoints, participants]);

  const stats = useMemo(() => {
    const total = programmes.length;
    const participated = programmes.filter((p) => p.isParticipated).length;
    const remaining = total - participated;
    const totalPoints = programmes.reduce((acc, p) => acc + p.totalPoints, 0);
    const rankPoints = programmes.reduce((acc, p) => acc + p.rankPoints, 0);
    const gradePointsSum = programmes.reduce((acc, p) => acc + p.gradePoints, 0);
    const prizesWon = programmes.filter((p) => p.position && p.position <= 3).length;
    const gradesWon = programmes.filter((p) => p.gradeName).length;
    return { total, participated, remaining, totalPoints, rankPoints, gradePointsSum, prizesWon, gradesWon };
  }, [programmes]);

  const declaredResultsList = useMemo(
    () =>
      results.filter((r) => {
        const itemExists = items.find((i) => i.id === r.itemId);
        return r.status === ResultStatus.DECLARED && !!itemExists;
      }),
    [results, items]
  );

  const milestoneState = useMemo(
    () => getMilestoneState(declaredResultsList, items.length),
    [declaredResultsList, items.length]
  );

  const teamStandings = useMemo(() => {
    if (!team) return null;
    const declaredCount = declaredResultsList.length;
    if (!milestoneState.isReached) {
      return {
        isMilestoneReached: false,
        isTotal: false,
        milestoneCount: 0,
        declaredCount,
        milestoneLabel: 'Pending Milestone 10',
        teamRank: '-',
        teamTotal: 0,
        allTeams: [] as { id: string; name: string; points: number; rank: number; isMyTeam: boolean }[],
      };
    }

    const tally: Record<string, number> = {};
    teams.forEach((t) => {
      tally[t.id] = 0;
    });

    milestoneState.results.forEach((res) => {
      const item = items.find((i) => i.id === res.itemId);
      if (!item) return;
      (res.winners || []).forEach((w) => {
        const p = participants.find((part) => part.id === w.participantId);
        if (!p || !p.teamId) return;

        let rankPts = 0;
        if (w.position === 1) rankPts = item.points?.first || 0;
        else if (w.position === 2) rankPts = item.points?.second || 0;
        else if (w.position === 3) rankPts = item.points?.third || 0;

        let gradePts = 0;
        if (w.gradeId) {
          const gradePool = item.type === ItemType.SINGLE ? gradePoints?.single || [] : gradePoints?.group || [];
          const gradeObj = gradePool.find((g) => g.id === w.gradeId);
          if (gradeObj) {
            gradePts =
              item.gradePointsOverride && item.gradePointsOverride[gradeObj.id] !== undefined
                ? item.gradePointsOverride[gradeObj.id]
                : gradeObj.points || 0;
          }
        }
        tally[p.teamId] = (tally[p.teamId] || 0) + rankPts + gradePts;
      });
    });

    const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const myIdx = sorted.findIndex(([id]) => id === team.id);
    const teamRank = myIdx !== -1 ? myIdx + 1 : '-';
    const teamTotal = tally[team.id] || 0;

    return {
      isMilestoneReached: true,
      isTotal: milestoneState.isTotal,
      milestoneCount: milestoneState.milestoneCount,
      declaredCount,
      milestoneLabel: milestoneState.label,
      teamRank,
      teamTotal,
      allTeams: sorted.map(([id, pts], idx) => ({
        id,
        name: teams.find((t) => t.id === id)?.name || 'Unknown',
        points: pts,
        rank: idx + 1,
        isMyTeam: id === team.id,
      })),
    };
  }, [teams, declaredResultsList, milestoneState, items, participants, gradePoints, team]);

  const handleShare = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#participant?chest=${encodeURIComponent(
      participant?.chestNumber || ''
    )}`;
    if (navigator.share) {
      navigator
        .share({
          title: `${participant?.name} | Amazio Knowledge Fest 2026`,
          text: `View schedule, participation progress and results for Chest #${participant?.chestNumber} (${participant?.name}).`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      });
    }
  };

  const formatTime = (timeStr?: string) => timeStr || 'TBA';

  return (
    <div className="min-h-screen bg-amazio-light-bg dark:bg-amazio-bg text-amazio-primary dark:text-zinc-100 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToHome}
              className="p-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-all active:scale-95 shadow-sm"
              title="Back to Fest Home"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Live Participant Portal
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight line-clamp-1 text-amazio-primary dark:text-rose-500">
                {state?.settings.heading || 'Amazio Knowledge Fest 2026'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {participant && (
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold hover:bg-emerald-500/20 transition-all active:scale-95"
                title="Share or Copy Link"
              >
                {copiedLink ? <Check size={15} /> : <Share2 size={15} />}
                <span className="hidden sm:inline">{copiedLink ? 'Link Copied' : 'Share'}</span>
              </button>
            )}
          </div>
        </div>

        {participant ? (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-emerald-600 via-teal-700 to-zinc-900 text-white p-6 sm:p-8 shadow-xl">
              <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-teal-400/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="flex-shrink-0 w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 flex flex-col items-center justify-center shadow-lg">
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 opacity-90">
                      CHEST
                    </span>
                    <span className="text-3xl sm:text-4xl font-black tracking-tight">{participant.chestNumber}</span>
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[10px] font-black uppercase tracking-wider mb-2 border border-white/10">
                      <ShieldCheck size={12} className="text-emerald-300" />
                      <span>Verified Participant</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                      {participant.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-emerald-100 font-medium">
                      {team && (
                        <span className="px-2.5 py-1 rounded-lg bg-black/20 border border-white/10 font-bold">
                          Team: {team.name}
                        </span>
                      )}
                      {category && (
                        <span className="px-2.5 py-1 rounded-lg bg-black/20 border border-white/10">
                          Category: {category.name}
                        </span>
                      )}
                      {participant.place && (
                        <span className="flex items-center gap-1 opacity-80">
                          <MapPin size={12} /> {participant.place}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex md:flex-col items-center justify-between md:justify-center md:text-center min-w-[140px]">
                  <span className="text-xs uppercase font-extrabold text-emerald-200 tracking-wider">Total Points</span>
                  <div className="text-3xl sm:text-4xl font-black text-amber-300 drop-shadow-sm">
                    {stats.totalPoints} <span className="text-xs font-bold text-white/80">PTS</span>
                  </div>
                  <span className="text-[10px] text-emerald-100 opacity-80">
                    {stats.rankPoints} Rank + {stats.gradePointsSum} Grade
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                  Enrolled
                </span>
                <div className="text-2xl sm:text-3xl font-black text-zinc-800 dark:text-zinc-100 mt-1">{stats.total}</div>
                <span className="text-[11px] text-zinc-500 font-medium">Programmes</span>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 shadow-sm text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Participated
                </span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                  {stats.participated}
                </div>
                <span className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">Completed</span>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 shadow-sm text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  Remaining
                </span>
                <div className="text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-300 mt-1">
                  {stats.remaining}
                </div>
                <span className="text-[11px] text-amber-600/80 dark:text-amber-400/80 font-medium">To Participate</span>
              </div>
              <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/40 shadow-sm text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">
                  Declared Prizes
                </span>
                <div className="text-2xl sm:text-3xl font-black text-purple-700 dark:text-purple-300 mt-1">
                  {stats.prizesWon}
                </div>
                <span className="text-[11px] text-purple-600/80 dark:text-purple-400/80 font-medium">Rank Positions</span>
              </div>
            </div>

            <div className="flex border-b border-zinc-200 dark:border-zinc-800 gap-2">
              <button
                onClick={() => setActiveSubTab('PROGRAMMES')}
                className={`pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 flex items-center gap-2 ${
                  activeSubTab === 'PROGRAMMES'
                    ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Calendar size={15} />
                <span>My Programmes ({stats.total})</span>
              </button>
              <button
                onClick={() => setActiveSubTab('RESULTS')}
                className={`pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 flex items-center gap-2 ${
                  activeSubTab === 'RESULTS'
                    ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Trophy size={15} />
                <span>Results & Points ({stats.totalPoints} Pts)</span>
              </button>
              {team && (
                <button
                  onClick={() => setActiveSubTab('TEAM')}
                  className={`pb-3 px-4 text-xs font-black uppercase tracking-wider transition-all border-b-2 flex items-center gap-2 ${
                    activeSubTab === 'TEAM'
                      ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Users size={15} />
                  <span>Team Standings</span>
                </button>
              )}
            </div>

            {activeSubTab === 'PROGRAMMES' && (
              <div className="space-y-3">
                {programmes.length === 0 ? (
                  <div className="text-center py-10 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                    <p className="text-zinc-500 text-sm">No programmes currently registered for this participant.</p>
                  </div>
                ) : (
                  programmes.map(({ item, schedule: sched, isGroup, isLeader, isParticipated, isDeclared, position, gradeName, totalPoints }) => (
                    <div
                      key={item.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.code && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[11px] font-bold">
                              {item.code}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                              isGroup
                                ? 'bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                                : 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            }`}
                          >
                            {isGroup ? (isLeader ? 'Group (Leader)' : 'Group Member') : 'Single Event'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 text-[10px] font-semibold">
                            {item.performanceType}
                          </span>
                          {item.medium && (
                            <span className="text-[11px] text-zinc-400 font-medium">• {item.medium}</span>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
                          {item.name}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                          {sched ? (
                            <>
                              <span className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                                <Calendar size={13} /> {sched.date}
                              </span>
                              <span className="flex items-center gap-1.5 font-medium">
                                <Clock size={13} /> {formatTime(sched.time)}
                              </span>
                              <span className="flex items-center gap-1.5 font-medium">
                                <MapPin size={13} /> Stage: {sched.stage || 'TBA'}
                              </span>
                            </>
                          ) : (
                            <span className="text-zinc-400 flex items-center gap-1 italic">
                              <Clock size={13} /> Schedule not announced yet
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-zinc-100 dark:border-zinc-800">
                        {isDeclared ? (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-xs font-extrabold border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 size={14} />
                            <span>Declared</span>
                          </div>
                        ) : isParticipated ? (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-xs font-extrabold border border-blue-200 dark:border-blue-800">
                            <CheckCircle2 size={14} />
                            <span>Participated / Judged</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 text-xs font-extrabold border border-amber-200 dark:border-amber-800">
                            <Clock size={14} />
                            <span>Upcoming / To Participate</span>
                          </div>
                        )}

                        {isDeclared && (position || gradeName) && (
                          <div className="flex items-center gap-2 mt-1">
                            {position && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-600 dark:text-amber-400 text-xs font-black">
                                {position === 1 ? '🥇 1st Place' : position === 2 ? '🥈 2nd Place' : '🥉 3rd Place'}
                              </span>
                            )}
                            {gradeName && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-black">
                                Grade {gradeName}
                              </span>
                            )}
                            <span className="text-xs font-black text-zinc-700 dark:text-zinc-300">+{totalPoints} Pts</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeSubTab === 'RESULTS' && (
              <div className="space-y-4">
                {programmes.filter((p) => p.isDeclared).length === 0 ? (
                  <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                    <Trophy size={36} className="mx-auto text-amber-400 mb-3 opacity-60" />
                    <h3 className="text-base font-bold">Results Awaiting Declaration</h3>
                    <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
                      Judges are currently reviewing presentations. Declared rankings, prize points and grade credits will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {programmes
                      .filter((p) => p.isDeclared)
                      .map(({ item, position, gradeName, rankPoints, gradePoints: gp, totalPoints }) => (
                        <div
                          key={item.id}
                          className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 uppercase">
                                {item.type}
                              </span>
                              <h4 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100">{item.name}</h4>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-zinc-500">
                              {position ? (
                                <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                  <Award size={13} /> Position:{' '}
                                  {position === 1 ? '1st Place' : position === 2 ? '2nd Place' : `${position}rd Place`} ({rankPoints} pts)
                                </span>
                              ) : null}
                              {gradeName ? (
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  Grade: {gradeName} ({gp} pts)
                                </span>
                              ) : null}
                              {!position && !gradeName && (
                                <span className="text-zinc-400 italic">Evaluation concluded • Certificate of Participation</span>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">+{totalPoints}</span>
                            <span className="text-[10px] font-bold text-zinc-400 uppercase block">Total Points</span>
                          </div>
                        </div>
                      ))}

                    <div className="p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
                      <div>
                        <p className="text-xs uppercase font-extrabold text-zinc-400 tracking-wider">
                          Overall Fest Contribution
                        </p>
                        <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
                          {stats.rankPoints} Rank Points + {stats.gradePointsSum} Grade Points
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-3xl font-black text-zinc-900 dark:text-white">{stats.totalPoints}</span>
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 ml-1">POINTS</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeSubTab === 'TEAM' && team && teamStandings && (
              <div className="space-y-4">
                <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-200">Team Standing</span>
                    {teamStandings.isMilestoneReached ? (
                      <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-white/20 text-white border border-white/30 uppercase tracking-wider shadow-sm">
                        {teamStandings.milestoneLabel}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[9px] font-black bg-amber-400/20 text-amber-200 border border-amber-300/30 uppercase tracking-wider">
                        Milestone 10 Pending
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-black mt-2">{team.name}</h3>
                  {teamStandings.isMilestoneReached ? (
                    <>
                      <div className="grid grid-cols-2 gap-4 mt-6">
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                          <span className="text-[10px] uppercase font-bold text-blue-100">Team Rank</span>
                          <div className="text-3xl font-black mt-1">#{teamStandings.teamRank}</div>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                          <span className="text-[10px] uppercase font-bold text-blue-100">Team Points</span>
                          <div className="text-3xl font-black mt-1">{teamStandings.teamTotal} PTS</div>
                        </div>
                      </div>
                      <p className="text-xs text-blue-100 mt-4 opacity-90">
                        {teamStandings.isTotal
                          ? 'Final official cumulative team standings across all declared items.'
                          : `Official team points up to Milestone ${teamStandings.milestoneCount}. Results beyond ${teamStandings.milestoneCount} will update once the next milestone is reached.`}
                      </p>
                    </>
                  ) : (
                    <div className="mt-6 p-5 rounded-2xl bg-black/20 backdrop-blur-md border border-white/10 text-center">
                      <div className="text-sm font-black text-amber-300 uppercase tracking-wider">Team Points Locked</div>
                      <p className="text-xs text-blue-100 mt-2 max-w-sm mx-auto leading-relaxed">
                        Team total points and standings will be published once competition results reach{' '}
                        <strong>10 declared items</strong>.
                      </p>
                      <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-xs font-bold text-white border border-white/10">
                        <span>Results Declared:</span>
                        <span className="text-amber-300 font-black">{teamStandings.declaredCount} / 10</span>
                      </div>
                    </div>
                  )}
                </div>

                {teamStandings.isMilestoneReached && teamStandings.allTeams.length > 0 && (
                  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
                      <h4 className="text-xs font-black uppercase tracking-widest text-zinc-500">Official Leaderboard</h4>
                      <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                        {teamStandings.milestoneLabel}
                      </span>
                    </div>
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 mt-2">
                      {teamStandings.allTeams.map((t) => (
                        <div
                          key={t.id}
                          className={`flex items-center justify-between py-3 px-3 rounded-2xl transition-all ${
                            t.isMyTeam
                              ? 'bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs ${
                                t.rank === 1
                                  ? 'bg-amber-400 text-amber-950'
                                  : t.rank === 2
                                  ? 'bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200'
                                  : t.rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                              }`}
                            >
                              {t.rank}
                            </span>
                            <span
                              className={`text-sm font-bold ${
                                t.isMyTeam ? 'text-indigo-600 dark:text-indigo-400 font-black' : 'text-zinc-800 dark:text-zinc-200'
                              }`}
                            >
                              {t.name} {t.isMyTeam && '(Your Team)'}
                            </span>
                          </div>
                          <span className="text-sm font-black tabular-nums text-zinc-900 dark:text-white">
                            {t.points} <span className="text-[10px] text-zinc-400 font-bold">PTS</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="pt-8 text-center text-xs text-zinc-400 dark:text-zinc-600 space-y-1">
              <p>{state?.settings.heading || 'Amazio Knowledge Fest 2026'} • Participant Pass Verification</p>
              <p className="text-[10px]">Data refreshes automatically with live scoring updates</p>
            </div>
          </div>
        ) : (
          <div className="text-center py-16 px-4 bg-white dark:bg-zinc-900/70 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <QrCode size={32} />
            </div>
            <h2 className="text-xl font-bold mb-2 text-amazio-primary dark:text-rose-500">
              {chestInput ? 'Participant Not Found' : 'Scan Your QR Code'}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {chestInput
                ? `We couldn't find any participant with chest number "${chestInput}". Please use your physical chest card QR code to access your personal dashboard.`
                : 'Please scan the QR code on your physical chest card to access your personal dashboard.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ParticipantPortal;
