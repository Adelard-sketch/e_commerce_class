/*
This page provides the admin landing page.
AI contribution: 22%; Personal effort: 78%.
I used AI to arrange the admin links by task.
Clear navigation makes the admin area easier to learn.
*/

import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (!user || user.role !== 'admin') {
      navigate('/login');
      return;
    }
    navigate('/admin/dashboard');
  }, [user, navigate]);

  return (
    <div style={{ padding: '24px', textAlign: 'center' }}>
      <p>{t('Redirecting to admin dashboard...')}</p>
    </div>
  );
}
