/*
This page lets admins review agent accounts.
AI contribution: 68%; Personal effort: 32%.
AI suggestions helped me shape agent review and approval steps.
I learned that approval, rejection, and editing need distinct states.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useToast, errorMessage } from '../context/ToastContext';
import './AdminAgents.css';
import {
  getAgents,
  approveAgent,
  rejectAgent,
  updateAgent,
  getAgentById,
  deleteAgent,
} from '../services/admin.service';
import { useTranslation } from '../hooks/useTranslation';

function initials(name) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function AdminAgents() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { notify } = useToast();

  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Modal state
  const [modalAgent, setModalAgent] = useState(null);
  const [modalMode, setModalMode] = useState('view'); // 'view' | 'approve' | 'reject' | 'edit' | 'delete'

  // Form state
  const [reason, setReason] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('10');
  const [promoMinItems, setPromoMinItems] = useState('3');
  const [editData, setEditData] = useState({ commissionRate: 10, notes: '' });

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    if (user.role !== 'admin') { navigate('/dashboard'); return; }
    fetchAgents();
  }, [user, navigate, filter]);

  // Auto-open review modal from query param
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const reviewId = params.get('reviewAgent');
    if (!reviewId) return;
    const found = agents.find((a) => a._id === reviewId);
    if (found) {
      openModal(found, 'view');
    } else if (agents.length > 0) {
      getAgentById(reviewId)
        .then((res) => {
          const agent = res?.data?.data || res?.data || res;
          if (agent) openModal(agent, 'view');
        })
        .catch(console.error);
    }
  }, [location.search, agents]);

  const fetchAgents = async () => {
    try {
      setLoading(true);
      const params = filter !== 'all' ? { status: filter } : {};
      const response = await getAgents(params);
      setAgents(response?.data?.data || response?.data || []);
    } catch (err) {
      console.error('Error fetching agents:', err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (agent, mode = 'view') => {
    setModalAgent(agent);
    setModalMode(mode);
    setReason('');
    if (mode === 'edit') {
      setEditData({
        commissionRate: agent.commissionRate || 10,
        notes: agent.notes || '',
        promoDiscount: agent.discount || 10,
        promoMinItems: agent.minItems || 3,
      });
    }
  };

  const closeModal = () => {
    setModalAgent(null);
    setModalMode('view');
    setReason('');
  };

  const handleApprove = async () => {
    if (!modalAgent) return;
    try {
      await approveAgent(modalAgent._id, {
        reason,
        promo: {
          discount: parseInt(promoDiscount) || 10,
          minItems: parseInt(promoMinItems) || 3,
        },
      });
      closeModal();
      fetchAgents();
      setPromoDiscount('10');
      setPromoMinItems('3');
    } catch (err) {
      console.error(err);
      notify(t('Failed to approve agent'), 'error');
    }
  };

  const handleReject = async () => {
    if (!reason.trim()) { notify(t('Please provide a rejection reason'), 'warning'); return; }
    try {
      await rejectAgent(modalAgent._id, reason);
      closeModal();
      fetchAgents();
    } catch (err) {
      console.error(err);
      notify(t('Failed to reject agent'), 'error');
    }
  };

  const handleSaveEdit = async () => {
    try {
      await updateAgent(modalAgent._id, editData);
      closeModal();
      fetchAgents();
    } catch (err) {
      console.error(err);
      notify(t('Failed to update agent'), 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteAgent(modalAgent._id);
      closeModal();
      fetchAgents();
    } catch (err) {
      console.error(err);
      notify(errorMessage(err, t('Failed to remove agent')), 'error');
    }
  };

  const filtered = agents.filter((a) => {
    const matchFilter = filter === 'all' || a.status === filter;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      (a.businessName || '').toLowerCase().includes(q) ||
      (a.city || '').toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  const counts = {
    all: agents.length,
    pending: agents.filter((a) => a.status === 'pending').length,
    approved: agents.filter((a) => a.status === 'approved').length,
    rejected: agents.filter((a) => a.status === 'rejected').length,
  };

  if (loading && agents.length === 0) {
    return <div className="aa-loading">{t('Loading agents…')}</div>;
  }

  return (
    <div className="aa-page">
      {/* ── Header ── */}
      <div className="aa-topbar">
        <div>
          <h1 className="aa-title">{t('Agent management')}</h1>
          <p className="aa-subtitle">
            {t('Review applications, assign promo codes, and manage agent accounts')}
          </p>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="aa-stats">
        <div className="aa-stat">
          <div className="aa-stat-label">{t('Total agents')}</div>
          <div className="aa-stat-value">{counts.all}</div>
          <span className="aa-pill aa-pill-info">{t('All')}</span>
        </div>
        <div className="aa-stat">
          <div className="aa-stat-label">{t('Pending review')}</div>
          <div className="aa-stat-value">{counts.pending}</div>
          <span className="aa-pill aa-pill-warning">{t('Action needed')}</span>
        </div>
        <div className="aa-stat">
          <div className="aa-stat-label">{t('Approved')}</div>
          <div className="aa-stat-value">{counts.approved}</div>
          <span className="aa-pill aa-pill-success">{t('Active')}</span>
        </div>
        <div className="aa-stat">
          <div className="aa-stat-label">{t('Rejected')}</div>
          <div className="aa-stat-value">{counts.rejected}</div>
          <span className="aa-pill aa-pill-danger">{t('Closed')}</span>
        </div>
      </div>

      {/* ── Filter + Search ── */}
      <div className="aa-filterbar">
        <span className="aa-filter-label">{t('Filter')}</span>
        {['all', 'pending', 'approved', 'rejected'].map((f) => (
          <button
            key={f}
            className={`aa-filter-btn${filter === f ? ' active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
          </button>
        ))}
        <input
          className="aa-search"
          type="text"
          placeholder={t('Search agents…')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* ── Grid ── */}
      <div className="aa-grid">
        {filtered.length === 0 ? (
          <div className="aa-empty">{t('No agents found')}</div>
        ) : (
          filtered.map((agent) => (
            <div
              key={agent._id}
              className="aa-card"
              onClick={() => openModal(agent, 'view')}
            >
              <div className="aa-card-top">
                <div className={`aa-avatar aa-avatar-${agent.status}`}>
                  {initials(agent.name)}
                </div>
                <div className="aa-card-info">
                  <div className="aa-card-name">{agent.name}</div>
                  <div className="aa-card-biz">
                    {agent.businessName || agent.city || '—'}
                  </div>
                  <span className={`aa-badge aa-badge-${agent.status}`}>
                    {agent.status}
                  </span>
                </div>
              </div>

              <div className="aa-card-body">
                <div>
                  <div className="aa-field-label">{t('Email')}</div>
                  <div className="aa-field-val">{agent.email}</div>
                </div>
                <div>
                  <div className="aa-field-label">{t('City')}</div>
                  <div className="aa-field-val">{agent.city || '—'}</div>
                </div>
                <div>
                  <div className="aa-field-label">{t('Phone')}</div>
                  <div className="aa-field-val">{agent.phone}</div>
                </div>
                <div>
                  {agent.status === 'approved' ? (
                    <>
                      <div className="aa-field-label">{t('Promo code')}</div>
                      <div className="aa-field-val">
                        <span className="aa-promo">{agent.code}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="aa-field-label">{t('WhatsApp')}</div>
                      <div className="aa-field-val">{agent.whatsapp || '—'}</div>
                    </>
                  )}
                </div>
              </div>

              <div className="aa-card-footer">
                {agent.status === 'pending' && (
                  <button
                    className="aa-btn aa-btn-primary"
                    onClick={(e) => { e.stopPropagation(); openModal(agent, 'view'); }}
                  >
                    {t('Review application')}
                  </button>
                )}
                {agent.status === 'approved' && (
                  <>
                    <button
                      className="aa-btn"
                      onClick={(e) => { e.stopPropagation(); openModal(agent, 'edit'); }}
                    >
                      {t('Edit')}
                    </button>
                    <button
                      className="aa-btn aa-btn-danger"
                      onClick={(e) => { e.stopPropagation(); openModal(agent, 'delete'); }}
                    >
                      {t('Remove')}
                    </button>
                  </>
                )}
                {agent.status === 'rejected' && (
                  <button className="aa-btn" disabled>
                    {t('Rejected')}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Modal ── */}
      {modalAgent && (
        <div className="aa-overlay" onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
          <div className="aa-modal">

            {/* Delete confirmation */}
            {modalMode === 'delete' && (
              <>
                <div className="aa-modal-hd">
                  <h2>{t('Remove agent')}</h2>
                  <button className="aa-close" onClick={closeModal}>&#x2715;</button>
                </div>
                <div className="aa-modal-body">
                  <div className="aa-warn">
                    <p><strong>{t('This action cannot be undone.')}</strong></p>
                    <p>
                      {t('You are about to permanently remove')}{' '}
                      <strong>{modalAgent.name}</strong> ({modalAgent.email}).
                    </p>
                  </div>
                  <p className="aa-muted">
                    {t('Any promo codes, commission history, and referral data associated with this agent will be lost.')}
                  </p>
                </div>
                <div className="aa-modal-ft">
                  <button className="aa-btn" onClick={closeModal}>{t('Cancel')}</button>
                  <button className="aa-btn aa-btn-danger" onClick={handleDelete}>
                    {t('Yes, remove agent')}
                  </button>
                </div>
              </>
            )}

            {/* Edit */}
            {modalMode === 'edit' && (
              <>
                <div className="aa-modal-hd">
                  <h2>{t('Edit agent — {name}', { name: modalAgent.name })}</h2>
                  <button className="aa-close" onClick={closeModal}>&#x2715;</button>
                </div>
                <div className="aa-modal-body">
                  <div className="aa-section">
                    <div className="aa-section-title">{t('Agent details')}</div>
                    <div className="aa-form-group">
                      <label>{t('Commission rate (%)')}</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={editData.commissionRate}
                        onChange={(e) =>
                          setEditData({ ...editData, commissionRate: parseFloat(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="aa-form-group">
                      <label>{t('Internal notes')}</label>
                      <textarea
                        rows={3}
                        placeholder={t('Add notes about this agent…')}
                        value={editData.notes}
                        onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                      />
                    </div>
                  </div>

                  {modalAgent.status === 'approved' && (
                    <div className="aa-section">
                      <div className="aa-section-title">{t('Promo code settings')}</div>
                      <div className="aa-form-group">
                        <label>{t('Promo discount (%)')}</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={editData.promoDiscount}
                          onChange={(e) =>
                            setEditData({ ...editData, promoDiscount: parseInt(e.target.value) || 10 })
                          }
                        />
                      </div>
                      <div className="aa-form-group">
                        <label>{t('Minimum items to activate discount')}</label>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={editData.promoMinItems}
                          onChange={(e) =>
                            setEditData({ ...editData, promoMinItems: parseInt(e.target.value) || 1 })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="aa-modal-ft">
                  <button className="aa-btn" onClick={closeModal}>{t('Cancel')}</button>
                  <button className="aa-btn aa-btn-primary" onClick={handleSaveEdit}>
                    {t('Save changes')}
                  </button>
                </div>
              </>
            )}

            {/* View / Approve / Reject */}
            {(modalMode === 'view' || modalMode === 'approve' || modalMode === 'reject') && (
              <>
                <div className="aa-modal-hd">
                  <h2>{t('Agent application — {name}', { name: modalAgent.name })}</h2>
                  <button className="aa-close" onClick={closeModal}>&#x2715;</button>
                </div>
                <div className="aa-modal-body">

                  {/* Actions (pending only) */}
                  {modalAgent.status === 'pending' && modalMode === 'view' && (
                    <div className="aa-section">
                      <div className="aa-section-title">{t('Actions')}</div>
                      <div className="aa-action-row">
                        <button className="aa-btn aa-btn-primary" onClick={() => setModalMode('approve')}>
                          {t('Approve')}
                        </button>
                        <button className="aa-btn aa-btn-danger" onClick={() => setModalMode('reject')}>
                          {t('Reject')}
                        </button>
                        <button className="aa-btn" onClick={() => openModal(modalAgent, 'delete')}>
                          {t('Remove')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Approve form */}
                  {modalMode === 'approve' && (
                    <div className="aa-section aa-section-form">
                      <div className="aa-section-title">{t('Approve and assign promo code')}</div>
                      <div className="aa-form-group">
                        <label>{t('Discount (%)')}</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={promoDiscount}
                          onChange={(e) => setPromoDiscount(e.target.value)}
                        />
                      </div>
                      <div className="aa-form-group">
                        <label>{t('Minimum items to activate discount')}</label>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={promoMinItems}
                          onChange={(e) => setPromoMinItems(e.target.value)}
                        />
                      </div>
                      <div className="aa-form-group">
                        <label>{t('Note (optional)')}</label>
                        <textarea
                          rows={2}
                          placeholder={t('Internal note…')}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Reject form */}
                  {modalMode === 'reject' && (
                    <div className="aa-section aa-section-form">
                      <div className="aa-section-title">{t('Reject application')}</div>
                      <div className="aa-form-group">
                        <label>{t('Reason for rejection *')}</label>
                        <textarea
                          rows={3}
                          placeholder={t('Provide a reason…')}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Promo code (approved) */}
                  {modalAgent.status === 'approved' && modalAgent.code && (
                    <div className="aa-section">
                      <div className="aa-section-title">{t('Promo code')}</div>
                      <div className="aa-promo-row">
                        <span className="aa-promo aa-promo-lg">{modalAgent.code}</span>
                        <span className="aa-muted">
                          {t('{rate}% commission', { rate: modalAgent.commissionRate })} ·{' '}
                          {modalAgent.active ? t('Active') : t('Inactive')}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Rejection reason (rejected) */}
                  {modalAgent.status === 'rejected' && modalAgent.rejectionReason && (
                    <div className="aa-section">
                      <div className="aa-section-title">{t('Rejection reason')}</div>
                      <div className="aa-warn">
                        <p>{modalAgent.rejectionReason}</p>
                      </div>
                    </div>
                  )}

                  {/* Personal info */}
                  <div className="aa-section">
                    <div className="aa-section-title">{t('Personal information')}</div>
                    <div className="aa-detail"><span>{t('Full name')}</span><span>{modalAgent.name}</span></div>
                    <div className="aa-detail"><span>{t('Email')}</span><span>{modalAgent.email}</span></div>
                    <div className="aa-detail"><span>{t('Phone')}</span><span>{modalAgent.phone}</span></div>
                    <div className="aa-detail"><span>{t('WhatsApp')}</span><span>{modalAgent.whatsapp || '—'}</span></div>
                    <div className="aa-detail"><span>{t('Address')}</span><span>{modalAgent.address || '—'}</span></div>
                  </div>

                  {/* Business info */}
                  <div className="aa-section">
                    <div className="aa-section-title">{t('Business information')}</div>
                    <div className="aa-detail"><span>{t('Business name')}</span><span>{modalAgent.businessName || '—'}</span></div>
                    <div className="aa-detail"><span>{t('City')}</span><span>{modalAgent.city || '—'}</span></div>
                    <div className="aa-detail"><span>{t('State')}</span><span>{modalAgent.state || '—'}</span></div>
                  </div>

                  {/* Quick contact */}
                  <div className="aa-section">
                    <div className="aa-section-title">{t('Quick contact')}</div>
                    <div className="aa-quick-links">
                      <a className="aa-quick-link" href={`mailto:${modalAgent.email}`}>{t('Email')}</a>
                      <a className="aa-quick-link" href={`tel:${modalAgent.phone}`}>{t('Call')}</a>
                      {modalAgent.whatsapp && (
                        <a
                          className="aa-quick-link"
                          href={`https://wa.me/${modalAgent.whatsapp.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t('WhatsApp')}
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer — only when action is selected */}
                {(modalMode === 'approve' || modalMode === 'reject') && (
                  <div className="aa-modal-ft">
                    <button className="aa-btn" onClick={() => setModalMode('view')}>
                      {t('Back')}
                    </button>
                    {modalMode === 'approve' && (
                      <button className="aa-btn aa-btn-primary" onClick={handleApprove}>
                        {t('Confirm approval')}
                      </button>
                    )}
                    {modalMode === 'reject' && (
                      <button className="aa-btn aa-btn-danger" onClick={handleReject}>
                        {t('Confirm rejection')}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
