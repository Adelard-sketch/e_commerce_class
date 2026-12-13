/*
This page opens the signed-in customer support workspace.
AI contribution: 95%; Personal effort: 5%.
AI supported the live messages, typing state, and chat updates.
A support conversation feels real only when updates arrive on time.
*/

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';
import ChatWorkspace from '../components/chat/ChatWorkspace';
import { PageHeader } from '../components/ui';

/* /messages for customers and agents, /admin/chats for the support team. */
export default function Chat({ support = false }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader
        title={support ? t('Customer support chat') : t('Messages')}
        subtitle={support
          ? t('Reply to customers in real time, follow up unread messages and resolve conversations.')
          : t('Chat with the YanguShop team about your orders, payments, products or apartments.')}
      />
      <ChatWorkspace mode={support ? 'support' : 'customer'} />
    </>
  );
}

/* Old /chat links (header, e-mails) lead to the right inbox for the signed-in user. */
export function ChatRedirect() {
  const { user } = useAuth();
  const { search } = useLocation();
  return <Navigate to={`${user?.role === 'admin' ? '/admin/chats' : '/messages'}${search}`} replace />;
}
