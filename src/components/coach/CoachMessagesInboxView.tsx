import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  MessageCircle,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import {
  getInitialsFromName,
  isCoachClientChatUnread,
  isCoachInquiryUnread,
} from '../../services/publicCatalogService';
import type { RemoteMessage } from '../../services/supabase';
import type { CoachClient, PublicCoachingInquiry } from '../../types/coach';
import { parseActivityMessage } from '../../utils/activityFeed';
import { formatShortDateNoComma, formatShortDateTimeNoComma } from '../../utils/units';
import { TrainerAvatar } from '../TrainerAvatar';

interface CoachMessagesInboxViewProps {
  open: boolean;
  coachId: string;
  clients: CoachClient[];
  cloudMessages: RemoteMessage[];
  inquiries: PublicCoachingInquiry[];
  readMap: Record<string, string>;
  onBack: () => void;
  onOpenClientMessages: (clientId: string, latestISO?: string) => void;
  onOpenInquiryChat: (inquiry: PublicCoachingInquiry) => void;
}

function formatInboxTimestamp(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return dt >= todayStart ? formatShortDateTimeNoComma(dt) : formatShortDateNoComma(dt);
}

function summarizeRemoteMessage(row: RemoteMessage): string {
  const event = parseActivityMessage(row.body);
  if (event) {
    if (event.kind === 'recipe') return `Shared recipe: ${event.title}`;
    if (event.kind === 'nutrition') return `Updated nutrition plan: ${event.title}`;
    if (event.kind === 'workout') return `Updated workout: ${event.title}`;
    if (event.kind === 'schedule') return `Schedule updated: ${event.title}`;
    if (event.kind === 'client-recipe') return `Logged ${event.title}`;
    if (event.kind === 'client-workout') return `Completed ${event.title}`;
    return event.title || 'Update';
  }
  return row.body;
}

export function CoachMessagesInboxView({
  open,
  coachId,
  clients,
  cloudMessages,
  inquiries,
  readMap,
  onBack,
  onOpenClientMessages,
  onOpenInquiryChat,
}: CoachMessagesInboxViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useAndroidBackHandler(open, () => {
    onBack();
    return true;
  }, 10);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onBack]);

  const clientThreads = useMemo(() => {
    return clients
      .map((client) => {
        const remoteRows = cloudMessages.filter((m) => m.client_id === client.id);
        const latestRemote = remoteRows[remoteRows.length - 1] ?? null;
        const latestIncomingRemote = [...remoteRows]
          .reverse()
          .find((m) => m.sender_id !== coachId);
        const localMsgs = client.messages ?? [];
        const latestLocal = localMsgs[localMsgs.length - 1] ?? null;

        let preview = client.planName
          ? `${client.planName} · Tap to message`
          : 'Tap to message client';
        let latestISO = '';
        if (latestRemote) {
          const prefix = latestRemote.sender_id === coachId ? 'You: ' : '';
          preview = `${prefix}${summarizeRemoteMessage(latestRemote)}`;
          latestISO = latestRemote.created_at;
        } else if (latestLocal) {
          const prefix = latestLocal.sender === 'coach' ? 'You: ' : '';
          preview = `${prefix}${latestLocal.text}`;
        }

        const unread = isCoachClientChatUnread(
          client.id,
          latestIncomingRemote?.created_at ?? null,
          readMap
        );

        return {
          client,
          preview,
          timeLabel: latestISO ? formatInboxTimestamp(latestISO) : latestLocal?.timeLabel ?? '',
          latestISO,
          unread,
          hasMessages: remoteRows.length > 0 || localMsgs.length > 0,
        };
      })
      .sort((a, b) => {
        if (a.unread !== b.unread) return a.unread ? -1 : 1;
        if (a.latestISO !== b.latestISO) return b.latestISO.localeCompare(a.latestISO);
        return a.client.name.localeCompare(b.client.name);
      });
  }, [clients, cloudMessages, coachId, readMap]);

  const connectedClientIds = useMemo(
    () => new Set(clients.flatMap((c) => [c.id, c.id.replace(/^c-inq-/, '')])),
    [clients]
  );

  const memberThreads = useMemo(() => {
    return inquiries
      .filter(
        (inq) =>
          inq.status !== 'closed' &&
          !connectedClientIds.has(inq.userId) &&
          (inq.source !== 'invite_code' || inq.messages.length > 0)
      )
      .sort((a, b) => {
        const aUnread = isCoachInquiryUnread(a, readMap);
        const bUnread = isCoachInquiryUnread(b, readMap);
        if (aUnread !== bUnread) return aUnread ? -1 : 1;
        return b.updatedAtISO.localeCompare(a.updatedAtISO);
      });
  }, [inquiries, connectedClientIds, readMap]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredClients = useMemo(() => {
    if (!normalizedQuery) return clientThreads;
    return clientThreads.filter((item) =>
      `${item.client.name} ${item.preview}`.toLowerCase().includes(normalizedQuery)
    );
  }, [clientThreads, normalizedQuery]);

  const filteredMembers = useMemo(() => {
    if (!normalizedQuery) return memberThreads;
    return memberThreads.filter((inq) => {
      const lastMsg = inq.messages[inq.messages.length - 1];
      return `${inq.userName} ${inq.recipeName ?? ''} ${lastMsg?.body ?? ''}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [memberThreads, normalizedQuery]);

  if (!open) return null;

  const totalThreads = clientThreads.length + memberThreads.length;

  return (
    <div
      role="region"
      aria-label="Trainer messages"
      className="fixed inset-0 z-[65] bg-surface lg:bg-surface-container-low text-on-surface flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative bg-surface lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden">
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-[20px] leading-[26px] font-bold text-on-surface truncate">
                  Messages
                </h1>
                <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  Client chats &amp; recipe messages
                </span>
              </div>
            </div>
          </div>

          {totalThreads > 0 && (
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages or members..."
                aria-label="Search messages"
                className={`w-full min-h-[44px] pl-9 ${
                  searchQuery ? 'pr-11' : 'pr-4'
                } rounded-full border border-outline-variant bg-surface-container-low font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:bg-surface focus:border-primary focus:outline-none`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-0.5 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {totalThreads === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-10 px-4">
              <div className="w-16 h-16 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant">
                <MessageCircle className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1 max-w-xs">
                <h2 className="font-title text-base font-bold text-on-surface">
                  No messages yet
                </h2>
                <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                  Messages from your clients and members who reach out from your public recipes will appear here.
                </p>
              </div>
            </div>
          ) : filteredClients.length === 0 && filteredMembers.length === 0 ? (
            <div className="rounded-3xl border border-outline-variant bg-surface-container-low/60 p-6 text-center">
              <p className="font-body text-sm text-on-surface-variant">
                No conversations matching “{searchQuery}”.
              </p>
            </div>
          ) : (
            <>
              {filteredMembers.length > 0 && (
                <section className="flex flex-col gap-2" aria-label="Member recipe messages">
                  <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant px-1">
                    Member Messages ({filteredMembers.length})
                  </h2>
                  <div className="flex flex-col gap-2">
                    {filteredMembers.map((inq) => {
                      const lastMsg = inq.messages[inq.messages.length - 1];
                      const unread = isCoachInquiryUnread(inq, readMap);
                      const timeLabel = formatInboxTimestamp(
                        lastMsg?.createdAtISO || inq.updatedAtISO
                      );
                      return (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => onOpenInquiryChat(inq)}
                          className="w-full rounded-2xl border border-outline-variant bg-surface p-3.5 flex items-center gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                        >
                          <div className="w-11 h-11 rounded-full bg-brand-lime text-primary font-title text-sm font-bold flex items-center justify-center shrink-0">
                            {inq.userInitials || getInitialsFromName(inq.userName)}
                          </div>
                          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {inq.userName}
                              </span>
                              <span className="font-mono text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                                {timeLabel}
                              </span>
                            </div>
                            {inq.recipeName && (
                              <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-on-surface-variant truncate">
                                <UtensilsCrossed className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span className="truncate">Via {inq.recipeName}</span>
                              </span>
                            )}
                            <p
                              className={`font-body text-xs line-clamp-1 ${
                                unread
                                  ? 'font-semibold text-on-surface'
                                  : 'text-on-surface-variant'
                              }`}
                            >
                              {lastMsg
                                ? `${lastMsg.senderRole === 'coach' ? 'You: ' : ''}${lastMsg.body}`
                                : 'Tap to message'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {unread && (
                              <span
                                className="w-2.5 h-2.5 rounded-full bg-brand-coral"
                                aria-label="Unread message"
                              />
                            )}
                            <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {filteredClients.length > 0 && (
                <section className="flex flex-col gap-2" aria-label="Active client chats">
                  <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant px-1">
                    Active Clients ({filteredClients.length})
                  </h2>
                  <div className="flex flex-col gap-2">
                    {filteredClients.map(({ client, preview, timeLabel, latestISO, unread }) => (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => onOpenClientMessages(client.id, latestISO)}
                        className="w-full rounded-2xl border border-outline-variant bg-surface p-3.5 flex items-center gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                      >
                        <TrainerAvatar
                          name={client.name}
                          initials={client.initials}
                          avatarUrl={client.avatarUrl}
                          className="w-11 h-11 rounded-full shrink-0"
                          textClassName="font-title text-sm font-bold"
                        />
                        <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                              {client.name}
                            </span>
                            {timeLabel && (
                              <span className="font-mono text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                                {timeLabel}
                              </span>
                            )}
                          </div>
                          <p
                            className={`font-body text-xs line-clamp-1 ${
                              unread ? 'font-semibold text-on-surface' : 'text-on-surface-variant'
                            }`}
                          >
                            {preview}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {unread && (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-brand-coral"
                              aria-label="Unread message"
                            />
                          )}
                          <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
