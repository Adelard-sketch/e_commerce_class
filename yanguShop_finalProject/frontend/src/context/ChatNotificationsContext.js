import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './AuthContext';
import { useToast } from './ToastContext';
import chatService from '../services/chat.service';
import { disconnectEcho, getEcho, getRealtimeInfo, onConnectionState } from '../realtime/echo';
import { t } from '../i18n/config';

/*
 * App-wide live chat state for the signed-in user:
 *  - unread message count (sidebar/header badges and the browser tab title);
 *  - one WebSocket subscription (user.{id} for customers, support for admins) whose events are
 *    re-published to the chat workspace through subscribe();
 *  - a toast when a new message arrives while the user is not looking at that conversation.
 * Without a WebSocket service the unread count is refreshed on an interval instead.
 */
export const ChatNotificationsContext = createContext({
  unread: 0, connection: 'idle', subscribe: () => () => {}, refreshUnread: () => {}, setActiveChat: () => {},
});

const BASE_TITLE = typeof document !== 'undefined' ? document.title : 'YanguShop';

export function ChatNotificationsProvider({ children }) {
  const auth = useContext(AuthContext);
  const user = auth?.user;
  const token = auth?.token;
  const userId = user?._id || user?.id;
  const isSupport = user?.role === 'admin';
  const { notify } = useToast();

  const [unread, setUnread] = useState(0);
  const [connection, setConnection] = useState('idle');
  const handlers = useRef(new Set());
  const activeChat = useRef(null);

  const subscribe = useCallback((fn) => {
    handlers.current.add(fn);
    return () => handlers.current.delete(fn);
  }, []);
  const emit = useCallback((type, payload) => handlers.current.forEach((fn) => fn(type, payload)), []);
  const setActiveChat = useCallback((id) => { activeChat.current = id; }, []);

  const refreshUnread = useCallback(() => {
    if (!token) return;
    chatService.unreadCount().then((data) => setUnread(data?.unreadMessages || 0)).catch(() => {});
  }, [token]);

  useEffect(() => onConnectionState(setConnection), []);

  // Connect (or fall back to polling) whenever the signed-in user changes.
  useEffect(() => {
    if (!token || !userId) {
      setUnread(0);
      disconnectEcho();
      return undefined;
    }
    refreshUnread();
    let cancelled = false;
    let channel = null;
    let channelName = null;
    let pollTimer = null;
    let echoRef = null;

    const onMessage = (data) => {
      emit('message.sent', data);
      const msg = data?.message;
      if (!msg || msg.senderId === userId) return;
      refreshUnread();
      const viewing = activeChat.current === msg.chatId && document.visibilityState === 'visible';
      if (!viewing) {
        const from = msg.senderRole === 'support' ? t('YanguShop support') : (msg.senderName || data?.chat?.customerName || t('Customer'));
        notify(t('New message from {name}', { name: from }), 'info');
      }
    };

    getEcho(token).then((echo) => {
      if (cancelled) return;
      if (!echo) {
        const seconds = Math.max(3, Number(getRealtimeInfo()?.pollInterval) || 4);
        pollTimer = setInterval(() => { refreshUnread(); emit('poll'); }, seconds * 1000 * 2);
        return;
      }
      echoRef = echo;
      channelName = isSupport ? 'support' : `user.${userId}`;
      channel = echo.private(channelName);
      channel
        .listen('.message.sent', onMessage)
        .listen('.messages.read', (data) => { emit('messages.read', data); refreshUnread(); })
        .listen('.chat.updated', (data) => emit('chat.updated', data));
    });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (echoRef && channelName) echoRef.leave(channelName);
    };
  }, [token, userId, isSupport, refreshUnread, emit, notify]);

  // Re-sync when the tab becomes visible again (missed events while asleep / offline).
  useEffect(() => {
    if (!token) return undefined;
    const onVisible = () => { if (document.visibilityState === 'visible') { refreshUnread(); emit('resync'); } };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible); };
  }, [token, refreshUnread, emit]);

  // Unread badge in the browser tab title.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '') || BASE_TITLE;
    document.title = unread > 0 ? `(${unread > 99 ? '99+' : unread}) ${base}` : base;
  }, [unread]);

  const value = useMemo(
    () => ({ unread, connection, subscribe, refreshUnread, setActiveChat, enabled: Boolean(token) }),
    [unread, connection, subscribe, refreshUnread, setActiveChat, token],
  );

  return <ChatNotificationsContext.Provider value={value}>{children}</ChatNotificationsContext.Provider>;
}

export const useChatNotifications = () => useContext(ChatNotificationsContext);
