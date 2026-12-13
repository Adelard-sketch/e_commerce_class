import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, Check, CheckCheck, CheckCircle2, Clock, Loader2, Mail, MessageSquarePlus,
  MessagesSquare, Phone, RotateCcw, Search, Send, Wifi, WifiOff,
} from 'lucide-react';
import useAuth from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { useToast, errorMessage } from '../../context/ToastContext';
import { useChatNotifications } from '../../context/ChatNotificationsContext';
import chatService from '../../services/chat.service';
import { getEcho, getRealtimeInfo } from '../../realtime/echo';
import useDebounce from '../../hooks/useDebounce';
import { EmptyState, ErrorAlert, Modal } from '../ui';
import './ChatWorkspace.css';

const STATUS_TONE = { open: 'ys-badge-warning', pending: 'ys-badge-info', resolved: 'ys-badge-success', closed: 'ys-badge-neutral' };
const CATEGORIES = ['general', 'order', 'payment', 'product', 'apartment', 'delivery', 'account', 'other'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_LENGTH = 2000;
const byId = (a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0);

function useLabels(t) {
  return useMemo(() => ({
    status: { open: t('Open'), pending: t('Answered'), resolved: t('Resolved'), closed: t('Closed') },
    category: {
      general: t('General question'), order: t('Order'), payment: t('Payment'), product: t('Product'),
      apartment: t('Apartment'), delivery: t('Delivery'), account: t('Account'), other: t('Other'),
    },
    priority: { low: t('Low'), medium: t('Medium'), high: t('High') },
  }), [t]);
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * Live chat between customers and YanguShop support.
 * mode "customer": the user's own conversations; mode "support": every conversation (admins).
 */
export default function ChatWorkspace({ mode = 'customer' }) {
  const isSupport = mode === 'support';
  const myRole = isSupport ? 'support' : 'customer';
  const { user, token } = useAuth();
  const myId = user?._id || user?.id;
  const { t, locale } = useTranslation();
  const labels = useLabels(t);
  const { notify } = useToast();
  const { subscribe, refreshUnread, setActiveChat, connection } = useChatNotifications();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('c');

  /* ---------------- conversation list ---------------- */
  const [conversations, setConversations] = useState([]);
  const [listState, setListState] = useState({ loading: true, error: '', page: 1, pages: 1 });
  const [tab, setTab] = useState('active');
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const debouncedQuery = useDebounce(query, 350);
  const [supportOnline, setSupportOnline] = useState(null);

  const loadList = useCallback(async ({ page = 1, quiet = false } = {}) => {
    if (!quiet) setListState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await chatService.list({ status: tab, q: debouncedQuery || undefined, unread: unreadOnly ? 1 : undefined, page, limit: 20 });
      setConversations((prev) => (page > 1 ? [...prev, ...data.conversations.filter((c) => !prev.some((p) => p._id === c._id))] : data.conversations));
      setListState({ loading: false, error: '', page: data.pagination.page, pages: data.pagination.pages });
      if (data.supportOnline !== null && data.supportOnline !== undefined) setSupportOnline(data.supportOnline);
    } catch (err) {
      setListState((s) => ({ ...s, loading: false, error: errorMessage(err, t('Could not load your conversations.')) }));
    }
  }, [tab, debouncedQuery, unreadOnly, t]);

  useEffect(() => { loadList(); }, [loadList]);

  /* ---------------- selected thread ---------------- */
  const [thread, setThread] = useState({ conversation: null, messages: [], hasMore: false, loading: false, error: '' });
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typing, setTyping] = useState(null);
  const scrollRef = useRef(null);
  const stickToBottom = useRef(true);
  const restoreScroll = useRef(null);
  const threadRef = useRef(thread);
  threadRef.current = thread;

  const select = useCallback((id) => {
    const next = new URLSearchParams(params);
    if (id) next.set('c', id); else next.delete('c');
    setParams(next, { replace: !id });
  }, [params, setParams]);

  const markRead = useCallback((id) => {
    if (document.visibilityState !== 'visible') return;
    chatService.markRead(id).then(() => {
      refreshUnread();
      setConversations((list) => list.map((c) => (c._id === id ? { ...c, unreadCount: 0 } : c)));
    }).catch(() => {});
  }, [refreshUnread]);

  useEffect(() => {
    setActiveChat(selectedId);
    setTyping(null);
    if (!selectedId) { setThread({ conversation: null, messages: [], hasMore: false, loading: false, error: '' }); return undefined; }
    let cancelled = false;
    setThread({ conversation: null, messages: [], hasMore: false, loading: true, error: '' });
    chatService.get(selectedId)
      .then((data) => {
        if (cancelled) return;
        stickToBottom.current = true;
        setThread({ conversation: data.conversation, messages: data.messages, hasMore: data.hasMore, loading: false, error: '' });
        if (data.conversation.unreadCount > 0) markRead(selectedId);
      })
      .catch((err) => {
        if (!cancelled) setThread({ conversation: null, messages: [], hasMore: false, loading: false, error: errorMessage(err, t('This conversation could not be opened.')) });
      });
    return () => { cancelled = true; setActiveChat(null); };
  }, [selectedId, setActiveChat, markRead, t]);

  const mergeConversation = useCallback((patch) => {
    if (!patch?._id) return;
    setConversations((list) => {
      const found = list.some((c) => c._id === patch._id);
      const merged = list.map((c) => (c._id === patch._id ? { ...c, ...patch, unreadCount: patch.unreadCount ?? c.unreadCount } : c));
      return found ? merged.sort((a, b) => String(b.lastMessageAt || '').localeCompare(String(a.lastMessageAt || ''))) : list;
    });
    setThread((th) => (th.conversation?._id === patch._id ? { ...th, conversation: { ...th.conversation, ...patch, unreadCount: th.conversation.unreadCount } } : th));
  }, []);

  const appendMessages = useCallback((chatId, incoming) => {
    if (!incoming.length) return;
    setThread((th) => {
      if (th.conversation?._id !== chatId) return th;
      const known = new Set(th.messages.map((m) => m._id));
      const fresh = incoming.filter((m) => !known.has(m._id));
      if (!fresh.length) return th;
      return { ...th, messages: [...th.messages, ...fresh].sort(byId) };
    });
  }, []);

  // Fetch anything newer than the last message we hold (used after reconnecting and when polling).
  const catchUp = useCallback(async () => {
    const th = threadRef.current;
    const id = th.conversation?._id;
    if (!id) return;
    const last = [...th.messages].reverse().find((m) => !m.pending);
    try {
      const data = last ? await chatService.newer(id, last._id) : await chatService.get(id);
      const incoming = data.messages || [];
      appendMessages(id, incoming);
      if (incoming.some((m) => m.senderRole !== myRole)) markRead(id);
    } catch { /* the next refresh will try again */ }
  }, [appendMessages, markRead, myRole]);

  // Events from the shared WebSocket subscription (or the polling fallback).
  useEffect(() => subscribe((type, data) => {
    if (type === 'message.sent') {
      const msg = data.message;
      const own = msg.senderId === myId && msg.senderRole === myRole;
      const viewing = msg.chatId === threadRef.current.conversation?._id;
      if (viewing) {
        appendMessages(msg.chatId, [msg]);
        setTyping(null);
        if (!own) markRead(msg.chatId);
      }
      setConversations((list) => {
        if (!list.some((c) => c._id === msg.chatId)) { loadList({ quiet: true }); return list; }
        return list.map((c) => (c._id === msg.chatId ? {
          ...c,
          status: data.chat.status,
          lastMessageAt: data.chat.lastMessageAt,
          lastMessagePreview: data.chat.lastMessagePreview,
          lastSenderRole: data.chat.lastSenderRole,
          unreadCount: own || viewing ? c.unreadCount : (c.unreadCount || 0) + 1,
        } : c)).sort((a, b) => String(b.lastMessageAt || '').localeCompare(String(a.lastMessageAt || '')));
      });
      setThread((th) => (th.conversation?._id === msg.chatId ? { ...th, conversation: { ...th.conversation, status: data.chat.status } } : th));
    } else if (type === 'messages.read') {
      if (data.readerRole === myRole) {
        setConversations((list) => list.map((c) => (c._id === data.chatId ? { ...c, unreadCount: 0 } : c)));
        return;
      }
      setThread((th) => (th.conversation?._id === data.chatId ? {
        ...th,
        messages: th.messages.map((m) => (m.senderRole === myRole && !m.readAt && !m.pending ? { ...m, readAt: data.readAt } : m)),
      } : th));
    } else if (type === 'chat.updated') {
      mergeConversation(data.chat);
    } else if (type === 'poll' || type === 'resync') {
      loadList({ quiet: true });
      catchUp();
    }
  }), [subscribe, myId, myRole, appendMessages, markRead, loadList, mergeConversation, catchUp]);

  // Typing indicator: server events on the conversation's own channel.
  useEffect(() => {
    if (!selectedId || !token) return undefined;
    let echoRef = null;
    let cancelled = false;
    let timer = null;
    getEcho(token).then((echo) => {
      if (!echo || cancelled) return;
      echoRef = echo;
      echo.private(`chat.${selectedId}`).listen('.typing', (data) => {
        if (data.userId === myId) return;
        setTyping(data.name || t('Someone'));
        clearTimeout(timer);
        timer = setTimeout(() => setTyping(null), 4000);
      });
    });
    return () => { cancelled = true; clearTimeout(timer); if (echoRef) echoRef.leave(`chat.${selectedId}`); };
  }, [selectedId, token, myId, t]);

  // Polling fallback while no WebSocket connection is available.
  const live = connection === 'connected';
  useEffect(() => {
    if (live) return undefined;
    const seconds = Math.max(3, Number(getRealtimeInfo()?.pollInterval) || 4);
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      catchUp();
      loadList({ quiet: true });
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [live, catchUp, loadList]);

  // A light refresh every minute keeps online status and ordering accurate.
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible') loadList({ quiet: true }); }, 60000);
    return () => clearInterval(timer);
  }, [loadList]);

  /* ---------------- scrolling ---------------- */
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (restoreScroll.current !== null) {
      el.scrollTop = el.scrollHeight - restoreScroll.current;
      restoreScroll.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [thread.messages, typing]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const loadOlder = async () => {
    const th = threadRef.current;
    const first = th.messages.find((m) => !m.pending);
    if (!th.conversation || !first) return;
    setLoadingOlder(true);
    try {
      const data = await chatService.older(th.conversation._id, first._id);
      restoreScroll.current = scrollRef.current ? scrollRef.current.scrollHeight - scrollRef.current.scrollTop : null;
      setThread((cur) => {
        const known = new Set(cur.messages.map((m) => m._id));
        return { ...cur, hasMore: data.hasMore, messages: [...data.messages.filter((m) => !known.has(m._id)), ...cur.messages].sort(byId) };
      });
    } catch (err) {
      notify(errorMessage(err, t('Could not load earlier messages.')), 'error');
    } finally {
      setLoadingOlder(false);
    }
  };

  /* ---------------- sending ---------------- */
  const [draft, setDraft] = useState('');
  const lastTypingSent = useRef(0);

  const onDraftChange = (e) => {
    setDraft(e.target.value.slice(0, MAX_LENGTH));
    const now = Date.now();
    if (live && thread.conversation && now - lastTypingSent.current > 3000) {
      lastTypingSent.current = now;
      chatService.typing(thread.conversation._id).catch(() => {});
    }
  };

  const deliver = useCallback(async (chatId, tempId, body) => {
    try {
      const data = await chatService.send(chatId, body);
      setThread((th) => {
        if (th.conversation?._id !== chatId) return th;
        const without = th.messages.filter((m) => m._id !== tempId && m._id !== data.message._id);
        return { ...th, conversation: { ...th.conversation, ...data.conversation }, messages: [...without, data.message].sort(byId) };
      });
      mergeConversation({ ...data.conversation, unreadCount: 0 });
    } catch (err) {
      setThread((th) => ({
        ...th,
        messages: th.messages.map((m) => (m._id === tempId ? { ...m, pending: false, failed: errorMessage(err, t('Not sent')) } : m)),
      }));
    }
  }, [mergeConversation, t]);

  const send = (e) => {
    e?.preventDefault();
    const body = draft.trim();
    const conv = thread.conversation;
    if (!body || !conv) return;
    // Temporary ids sort after every real id, so pending messages stay at the bottom.
    const tempId = `zzzz-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    stickToBottom.current = true;
    setThread((th) => ({
      ...th,
      messages: [...th.messages, { _id: tempId, chatId: conv._id, senderId: myId, senderRole: myRole, senderName: user?.name, body, createdAt: new Date().toISOString(), pending: true }],
    }));
    setDraft('');
    deliver(conv._id, tempId, body);
  };

  const retry = (msg) => {
    setThread((th) => ({ ...th, messages: th.messages.map((m) => (m._id === msg._id ? { ...m, pending: true, failed: null } : m)) }));
    deliver(msg.chatId, msg._id, msg.body);
  };

  const onComposerKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  };

  /* ---------------- conversation actions ---------------- */
  const [updating, setUpdating] = useState(false);
  const updateConversation = async (patch, successText) => {
    if (!thread.conversation) return;
    setUpdating(true);
    try {
      const conversation = await chatService.update(thread.conversation._id, patch);
      mergeConversation(conversation);
      if (successText) notify(successText, 'success');
      if (patch.status && tab !== 'all') loadList({ quiet: true });
    } catch (err) {
      notify(errorMessage(err, t('The conversation could not be updated.')), 'error');
    } finally {
      setUpdating(false);
    }
  };

  /* ---------------- new conversation (customers) ---------------- */
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState({ subject: '', category: 'general', message: '' });
  const [newError, setNewError] = useState('');
  const [creating, setCreating] = useState(false);

  const createConversation = async (e) => {
    e.preventDefault();
    if (!newForm.message.trim()) { setNewError(t('Please write your message.')); return; }
    setCreating(true);
    setNewError('');
    try {
      const data = await chatService.create(newForm);
      setNewOpen(false);
      setNewForm({ subject: '', category: 'general', message: '' });
      setTab('active');
      setConversations((list) => [data.conversation, ...list.filter((c) => c._id !== data.conversation._id)]);
      select(data.conversation._id);
    } catch (err) {
      setNewError(errorMessage(err, t('Your message could not be sent.')));
    } finally {
      setCreating(false);
    }
  };

  /* ---------------- formatting ---------------- */
  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }), [locale]);
  const dayFmt = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), [locale]);
  const shortFmt = useMemo(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }), [locale]);

  const listTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return sameDay(d, new Date()) ? timeFmt.format(d) : shortFmt.format(d);
  };
  const dayLabel = (d) => {
    const today = new Date();
    const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (sameDay(d, today)) return t('Today');
    if (sameDay(d, yesterday)) return t('Yesterday');
    return dayFmt.format(d);
  };

  const conv = thread.conversation;
  const otherName = conv ? (isSupport ? conv.customer?.name || t('Customer') : t('YanguShop support')) : '';
  const otherOnline = conv ? (isSupport ? conv.customer?.online : supportOnline) : false;
  const isClosed = conv?.status === 'closed';
  const canSend = conv && (!isClosed || isSupport);
  const tabs = [
    { id: 'active', label: t('Active') },
    { id: 'resolved', label: t('Resolved') },
    { id: 'all', label: t('All') },
  ];

  return (
    <div className={`cw${selectedId ? ' cw-has-thread' : ''}`}>
      {/* ------------ sidebar ------------ */}
      <aside className="cw-sidebar" aria-label={t('Conversations')}>
        <div className="cw-sidebar-head">
          <div className="cw-sidebar-title">
            <h2>{isSupport ? t('Customer conversations') : t('My conversations')}</h2>
            <span className={`cw-conn ${live ? 'is-live' : ''}`} title={live ? t('Live updates on') : t('Refreshing automatically every few seconds')}>
              {live ? <Wifi size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
              <span>{live ? t('Live') : t('Auto-refresh')}</span>
            </span>
          </div>
          {!isSupport && (
            <button type="button" className="ys-btn ys-btn-primary ys-btn-sm cw-new-btn" onClick={() => { setNewError(''); setNewOpen(true); }}>
              <MessageSquarePlus size={16} aria-hidden="true" /> {t('New conversation')}
            </button>
          )}
          <label className="cw-search">
            <Search size={16} aria-hidden="true" />
            <span className="ys-sr-only">{t('Search conversations')}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={isSupport ? t('Search by customer, email or subject') : t('Search conversations')} />
          </label>
          <div className="cw-tabs" role="tablist" aria-label={t('Filter conversations')}>
            {tabs.map((item) => (
              <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
                {t(item.label)}
              </button>
            ))}
            <label className="cw-unread-toggle">
              <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
              <span>{t('Unread')}</span>
            </label>
          </div>
        </div>

        <div className="cw-list">
          {listState.error && <div className="cw-pad"><ErrorAlert message={listState.error} onRetry={() => loadList()} /></div>}
          {listState.loading && !conversations.length && (
            <ul className="cw-skeleton" aria-busy="true" aria-label={t('Loading…')}>
              {[0, 1, 2, 3].map((i) => <li key={i}><span /><span /></li>)}
            </ul>
          )}
          {!listState.loading && !listState.error && !conversations.length && (
            <EmptyState
              icon={MessagesSquare}
              title={debouncedQuery || unreadOnly ? t('No matching conversations') : t('No conversations yet')}
              message={isSupport ? t('Customer messages will appear here as soon as they arrive.') : t('Ask us anything about an order, a payment, a product or an apartment.')}
            />
          )}
          <ul>
            {conversations.map((c) => {
              const name = isSupport ? c.customer?.name || t('Customer') : c.subject;
              return (
                <li key={c._id}>
                  <button type="button" className={`cw-item${c._id === selectedId ? ' active' : ''}${c.unreadCount ? ' unread' : ''}`} onClick={() => select(c._id)}>
                    <span className="cw-avatar" aria-hidden="true">
                      {(name || '?').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                      {isSupport && c.customer?.online && <i className="cw-dot" />}
                    </span>
                    <span className="cw-item-body">
                      <span className="cw-item-top">
                        <strong>{name}</strong>
                        <time dateTime={c.lastMessageAt || undefined}>{listTime(c.lastMessageAt)}</time>
                      </span>
                      {isSupport && <span className="cw-item-subject">{c.subject}</span>}
                      <span className="cw-item-preview">
                        {c.lastSenderRole === myRole && <span className="cw-you">{t('You:')} </span>}
                        {c.lastMessagePreview || t('No messages yet')}
                      </span>
                      <span className="cw-item-meta">
                        <span className={`ys-badge ${STATUS_TONE[c.status] || ''}`}>{labels.status[c.status] || c.status}</span>
                        {isSupport && c.priority === 'high' && <span className="ys-badge ys-badge-danger">{labels.priority.high}</span>}
                        {c.unreadCount > 0 && <span className="cw-unread" aria-label={t('{count} unread', { count: c.unreadCount })}>{c.unreadCount}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {listState.page < listState.pages && (
            <div className="cw-pad">
              <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm ys-btn-block" onClick={() => loadList({ page: listState.page + 1, quiet: true })}>
                {t('Load more')}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ------------ thread ------------ */}
      <section className="cw-thread" aria-label={t('Conversation')}>
        {!selectedId && (
          <div className="cw-placeholder">
            <EmptyState
              icon={MessagesSquare}
              title={t('Select a conversation')}
              message={isSupport ? t('Choose a conversation on the left to read and reply.') : t('Choose a conversation or start a new one. Our team usually replies within a few minutes during business hours.')}
              action={!isSupport && (
                <button type="button" className="ys-btn ys-btn-primary" onClick={() => setNewOpen(true)}>
                  <MessageSquarePlus size={16} aria-hidden="true" /> {t('New conversation')}
                </button>
              )}
            />
          </div>
        )}

        {selectedId && thread.loading && (
          <div className="cw-placeholder" role="status"><Loader2 className="cw-spin" size={22} aria-hidden="true" /> {t('Loading conversation…')}</div>
        )}
        {selectedId && thread.error && (
          <div className="cw-pad">
            <button type="button" className="ys-btn ys-btn-ghost ys-btn-sm cw-back" onClick={() => select(null)}><ArrowLeft size={16} aria-hidden="true" /> {t('Back')}</button>
            <ErrorAlert message={thread.error} />
          </div>
        )}

        {conv && (
          <>
            <header className="cw-thread-head">
              <button type="button" className="ys-icon-btn cw-back" onClick={() => select(null)} aria-label={t('Back to conversations')}>
                <ArrowLeft size={18} />
              </button>
              <div className="cw-thread-who">
                <strong>{otherName}</strong>
                <span className={`cw-presence ${otherOnline ? 'on' : ''}`}>
                  <i aria-hidden="true" /> {otherOnline ? t('Online') : isSupport ? t('Offline') : t('Away, we will reply as soon as possible')}
                </span>
              </div>
              <div className="cw-thread-actions">
                <span className={`ys-badge ${STATUS_TONE[conv.status] || ''}`}>{labels.status[conv.status] || conv.status}</span>
                {isSupport ? (
                  <>
                    <label className="ys-sr-only" htmlFor="cw-status">{t('Status')}</label>
                    <select id="cw-status" className="ys-select cw-select" value={conv.status} disabled={updating} onChange={(e) => updateConversation({ status: e.target.value }, t('Conversation updated'))}>
                      {Object.keys(labels.status).map((s) => <option key={s} value={s}>{labels.status[s]}</option>)}
                    </select>
                    <label className="ys-sr-only" htmlFor="cw-priority">{t('Priority')}</label>
                    <select id="cw-priority" className="ys-select cw-select" value={conv.priority || 'medium'} disabled={updating} onChange={(e) => updateConversation({ priority: e.target.value })}>
                      {PRIORITIES.map((p) => <option key={p} value={p}>{t('Priority: {level}', { level: labels.priority[p] })}</option>)}
                    </select>
                  </>
                ) : conv.status === 'resolved' || conv.status === 'closed' ? (
                  conv.status === 'resolved' && (
                    <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={updating} onClick={() => updateConversation({ status: 'open' }, t('Conversation reopened'))}>
                      <RotateCcw size={15} aria-hidden="true" /> <span className="cw-btn-label">{t('Reopen')}</span>
                    </button>
                  )
                ) : (
                  <button type="button" className="ys-btn ys-btn-secondary ys-btn-sm" disabled={updating} onClick={() => updateConversation({ status: 'resolved' }, t('Marked as resolved'))} aria-label={t('Mark as resolved')} title={t('Mark as resolved')}>
                    <CheckCircle2 size={15} aria-hidden="true" /> <span className="cw-btn-label">{t('Mark as resolved')}</span>
                  </button>
                )}
              </div>
            </header>

            <div className="cw-thread-sub">
              <span><strong>{conv.subject}</strong> · {labels.category[conv.category] || conv.category}</span>
              {isSupport && conv.customer && (
                <span className="cw-contact">
                  {conv.customer.email && <a href={`mailto:${conv.customer.email}`}><Mail size={14} aria-hidden="true" /> {conv.customer.email}</a>}
                  {conv.customer.phone && <a href={`tel:${conv.customer.phone}`}><Phone size={14} aria-hidden="true" /> {conv.customer.phone}</a>}
                  {conv.assignee && <span>{t('Assigned to {name}', { name: conv.assignee.name })}</span>}
                </span>
              )}
            </div>

            <div className="cw-messages" ref={scrollRef} onScroll={onScroll} aria-live="polite" aria-relevant="additions">
              {thread.hasMore && (
                <div className="cw-older">
                  <button type="button" className="ys-btn ys-btn-ghost ys-btn-sm" onClick={loadOlder} disabled={loadingOlder}>
                    {loadingOlder ? <Loader2 className="cw-spin" size={14} aria-hidden="true" /> : null} {t('Load earlier messages')}
                  </button>
                </div>
              )}
              {!thread.messages.length && <p className="cw-empty-thread">{t('No messages yet. Say hello!')}</p>}
              {thread.messages.map((m, i) => {
                const mine = m.senderRole === myRole && (isSupport || m.senderId === myId);
                const date = new Date(m.createdAt);
                const prev = thread.messages[i - 1];
                const showDay = !prev || !sameDay(new Date(prev.createdAt), date);
                const author = m.senderRole === 'support' ? (isSupport ? m.senderName || t('Support') : t('YanguShop support')) : (m.senderName || t('Customer'));
                return (
                  <React.Fragment key={m._id}>
                    {showDay && <div className="cw-day"><span>{dayLabel(date)}</span></div>}
                    <div className={`cw-msg ${mine ? 'mine' : 'theirs'}${m.failed ? ' failed' : ''}`}>
                      {!mine && (!prev || prev.senderRole !== m.senderRole || showDay) && <span className="cw-author">{author}</span>}
                      <div className="cw-bubble">{m.body}</div>
                      <span className="cw-meta">
                        <time dateTime={m.createdAt}>{timeFmt.format(date)}</time>
                        {mine && (m.pending ? <Clock size={13} aria-label={t('Sending')} />
                          : m.failed ? <AlertCircle size={13} aria-label={t('Not sent')} />
                            : m.readAt ? <CheckCheck size={14} className="cw-read" aria-label={t('Read')} />
                              : <Check size={14} aria-label={t('Sent')} />)}
                      </span>
                      {m.failed && (
                        <button type="button" className="cw-retry" onClick={() => retry(m)}>{m.failed} · {t('Try again')}</button>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
              {typing && <div className="cw-typing" role="status"><span className="cw-dots"><i /><i /><i /></span> {t('{name} is typing…', { name: typing })}</div>}
            </div>

            {canSend ? (
              <form className="cw-composer" onSubmit={send}>
                <label htmlFor="cw-input" className="ys-sr-only">{t('Your message')}</label>
                <textarea
                  id="cw-input"
                  rows={1}
                  value={draft}
                  onChange={onDraftChange}
                  onKeyDown={onComposerKey}
                  placeholder={conv.status === 'resolved' && !isSupport ? t('Write a message to reopen this conversation…') : t('Write a message…')}
                  maxLength={MAX_LENGTH}
                />
                <button type="submit" className="ys-btn ys-btn-primary cw-send" disabled={!draft.trim()} aria-label={t('Send')}>
                  <Send size={18} aria-hidden="true" />
                </button>
                {draft.length > MAX_LENGTH - 200 && <span className="cw-count">{draft.length}/{MAX_LENGTH}</span>}
              </form>
            ) : (
              <p className="cw-closed-note">{t('This conversation is closed. Start a new conversation if you need more help.')}</p>
            )}
          </>
        )}
      </section>

      <Modal
        open={newOpen}
        title={t('New conversation')}
        onClose={() => setNewOpen(false)}
        footer={(
          <>
            <button type="button" className="ys-btn ys-btn-secondary" onClick={() => setNewOpen(false)}>{t('Cancel')}</button>
            <button type="submit" form="cw-new-form" className="ys-btn ys-btn-primary" disabled={creating}>
              {creating ? t('Sending…') : t('Send message')}
            </button>
          </>
        )}
      >
        <form id="cw-new-form" className="ys-form" onSubmit={createConversation}>
          {newError && <ErrorAlert message={newError} />}
          <div className="ys-field">
            <label htmlFor="cw-new-category">{t('Topic')}</label>
            <select id="cw-new-category" className="ys-select" value={newForm.category} onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{labels.category[c]}</option>)}
            </select>
          </div>
          <div className="ys-field">
            <label htmlFor="cw-new-subject">{t('Subject (optional)')}</label>
            <input id="cw-new-subject" className="ys-input" maxLength={150} value={newForm.subject} onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })} placeholder={t('For example: delivery of my order')} />
          </div>
          <div className="ys-field">
            <label htmlFor="cw-new-message">{t('Message')}</label>
            <textarea id="cw-new-message" className="ys-input" rows={5} maxLength={MAX_LENGTH} required value={newForm.message} onChange={(e) => setNewForm({ ...newForm, message: e.target.value })} placeholder={t('How can we help you?')} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
