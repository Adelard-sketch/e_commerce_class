/*
This page lets admins manage promotional codes.
AI contribution: 78%; Personal effort: 22%.
AI helped me connect promo codes with their discount rules.
Promotion limits must be clear before a code is used.
*/

import React, { useState, useEffect } from 'react';
import useAuth from '../hooks/useAuth';
import { useToast, errorMessage } from '../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { getPromos, createPromo, updatePromo, deletePromo, getAgents } from '../services/admin.service';
import './AdminPromos.css';
import { useTranslation } from '../hooks/useTranslation';

export default function AdminPromos() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();

  const [promos, setPromos] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'active', 'expired'

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create', 'edit', 'delete'
  const [selectedPromo, setSelectedPromo] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discount: '10',
    discountType: 'percentage',
    minItems: '1',
    maxUses: '-1',
    agentId: '',
    active: true,
    firstTimeCustomersOnly: false,
    startsAt: '',
    endsAt: '',
  });

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    if (user.role !== 'admin') { navigate('/dashboard'); return; }
    fetchData();
  }, [user, navigate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [promosRes, agentsRes] = await Promise.all([
        getPromos(),
        getAgents({ limit: 100 }),
      ]);
      setPromos(promosRes?.data?.data || promosRes?.data || []);
      const agentList = agentsRes?.data?.data || agentsRes?.data || [];
      setAgents(Array.isArray(agentList) ? agentList : []);
    } catch (err) {
      console.error('Error fetching promos:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedPromo(null);
    setFormData({
      code: '',
      description: '',
      discount: '10',
      discountType: 'percentage',
      minItems: '1',
      maxUses: '-1',
      agentId: '',
      active: true,
      firstTimeCustomersOnly: false,
      startsAt: '',
      endsAt: '',
    });
    setShowModal(true);
  };

  const openEditModal = (promo) => {
    setModalMode('edit');
    setSelectedPromo(promo);
    setFormData({
      code: promo.code,
      description: promo.description || '',
      discount: String(promo.discount || 10),
      discountType: promo.discountType || 'percentage',
      minItems: String(promo.minItems || 1),
      maxUses: String(promo.maxUses ?? -1),
      agentId: promo.agentId || '',
      active: promo.active ?? true,
      firstTimeCustomersOnly: promo.firstTimeCustomersOnly ?? false,
      startsAt: promo.startsAt ? promo.startsAt.slice(0, 10) : '',
      endsAt: promo.endsAt ? promo.endsAt.slice(0, 10) : '',
    });
    setShowModal(true);
  };

  const openDeleteModal = (promo) => {
    setModalMode('delete');
    setSelectedPromo(promo);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedPromo(null);
    setModalMode('create');
  };

  const handleSave = async () => {
    try {
      const data = {
        code: formData.code,
        description: formData.description,
        discount: parseInt(formData.discount) || 10,
        discountType: formData.discountType,
        minItems: parseInt(formData.minItems) || 1,
        maxUses: parseInt(formData.maxUses) || -1,
        agentId: formData.agentId || null,
        active: formData.active,
        firstTimeCustomersOnly: formData.firstTimeCustomersOnly,
        startsAt: formData.startsAt || null,
        endsAt: formData.endsAt || null,
      };

      if (modalMode === 'create') {
        await createPromo(data);
      } else if (modalMode === 'edit') {
        await updatePromo(selectedPromo._id, data);
      }
      closeModal();
      fetchData();
    } catch (err) {
      console.error('Error saving promo:', err);
      notify(errorMessage(err, t('Failed to save promo')), 'error');
    }
  };

  const handleDelete = async () => {
    if (!selectedPromo) return;
    try {
      await deletePromo(selectedPromo._id);
      closeModal();
      fetchData();
    } catch (err) {
      console.error('Error deleting promo:', err);
      notify(errorMessage(err, t('Failed to delete promo')), 'error');
    }
  };

  const filtered = promos.filter((p) => {
    const matchFilter = 
      filter === 'all' ||
      (filter === 'active' && p.active) ||
      (filter === 'expired' && (!p.active || (p.endsAt && new Date(p.endsAt) < new Date())));
    
    const q = search.toLowerCase();
    const matchSearch = !q || 
      p.code.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q);
    
    return matchFilter && matchSearch;
  });

  const counts = {
    all: promos.length,
    active: promos.filter(p => p.active).length,
    expired: promos.filter(p => !p.active || (p.endsAt && new Date(p.endsAt) < new Date())).length,
  };

  if (loading) return <div className="ap-loading">{t('Loading promos…')}</div>;

  return (
    <div className="ap-page">
      {/* ── Header ── */}
      <div className="ap-topbar">
        <div>
          <h1 className="ap-title">{t('Promotions')}</h1>
          <p className="ap-subtitle">{t('Create and manage discount codes and promotional campaigns')}</p>
        </div>
        <button className="ap-btn ap-btn-primary" onClick={openCreateModal}>
          {t('+ New promo code')}
        </button>
      </div>

      {/* ── Stats ── */}
      <div className="ap-stats">
        <div className="ap-stat">
          <div className="ap-stat-label">{t('Total promos')}</div>
          <div className="ap-stat-value">{counts.all}</div>
        </div>
        <div className="ap-stat">
          <div className="ap-stat-label">{t('Active')}</div>
          <div className="ap-stat-value">{counts.active}</div>
          <span className="ap-pill ap-pill-success">{t('Running')}</span>
        </div>
        <div className="ap-stat">
          <div className="ap-stat-label">{t('Expired')}</div>
          <div className="ap-stat-value">{counts.expired}</div>
          <span className="ap-pill ap-pill-danger">{t('Inactive')}</span>
        </div>
      </div>

      {/* ── Filter + Search ── */}
      <div className="ap-filterbar">
        <span className="ap-filter-label">{t('Filter')}</span>
        {['all', 'active', 'expired'].map((f) => (
          <button
            key={f}
            className={`ap-filter-btn${filter === f ? ' active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f]})
          </button>
        ))}
        <input
          className="ap-search"
          type="text"
          placeholder={t('Search promos…')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* ── Table ── */}
      <div className="ap-table-wrap">
        {filtered.length === 0 ? (
          <div className="ap-empty">{t('No promos found')}</div>
        ) : (
          <table className="ap-table">
            <thead>
              <tr>
                <th>{t('Code')}</th>
                <th>{t('Description')}</th>
                <th>{t('Discount')}</th>
                <th>{t('Min Items')}</th>
                <th>{t('Agent')}</th>
                <th>{t('Status')}</th>
                <th>{t('Usage')}</th>
                <th>{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((promo) => {
                const isExpired = promo.endsAt && new Date(promo.endsAt) < new Date();
                const agentName = agents.find(a => a._id === promo.agentId)?.name || '—';
                return (
                  <tr key={promo._id}>
                    <td><strong>{promo.code}</strong></td>
                    <td>{promo.description || '—'}</td>
                    <td>{promo.discount}%</td>
                    <td>{promo.minItems || 1}</td>
                    <td>{agentName}</td>
                    <td>
                      <span className={`ap-badge ${promo.active && !isExpired ? 'ap-badge-active' : 'ap-badge-inactive'}`}>
                        {promo.active && !isExpired ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td>{promo.usageCount || 0} / {promo.maxUses === -1 ? '∞' : promo.maxUses}</td>
                    <td className="ap-actions">
                      <button className="ap-btn-sm" onClick={() => openEditModal(promo)}>{t('Edit')}</button>
                      <button className="ap-btn-sm ap-btn-danger" onClick={() => openDeleteModal(promo)}>{t('Delete')}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modal ── */}
      {showModal && (
        <div className="ap-modal-overlay" onClick={closeModal}>
          <div className="ap-modal" onClick={(e) => e.stopPropagation()}>
            {modalMode === 'create' && (
              <>
                <div className="ap-modal-hd">
                  <h2>{t('Create new promo code')}</h2>
                  <button className="ap-close" onClick={closeModal}>✕</button>
                </div>
                <div className="ap-modal-body">
                  <div className="ap-form-group">
                    <label>{t('Code *')}</label>
                    <input
                      type="text"
                      placeholder={t('e.g., SUMMER20')}
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    />
                  </div>
                  <div className="ap-form-group">
                    <label>{t('Description')}</label>
                    <input
                      type="text"
                      placeholder={t('e.g., Summer sale discount')}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Discount')}</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.discount}
                        onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Type')}</label>
                      <select value={formData.discountType} onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}>
                        <option value="percentage">{t('Percentage (%)')}</option>
                        <option value="fixed">{t('Fixed Amount')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Minimum items')}</label>
                      <input
                        type="number"
                        min="1"
                        value={formData.minItems}
                        onChange={(e) => setFormData({ ...formData, minItems: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Max uses (-1 = unlimited)')}</label>
                      <input
                        type="number"
                        value={formData.maxUses}
                        onChange={(e) => setFormData({ ...formData, maxUses: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="ap-form-group">
                    <label>{t('Assign to agent (optional)')}</label>
                    <select value={formData.agentId} onChange={(e) => setFormData({ ...formData, agentId: e.target.value })}>
                      <option value="">{t('— No agent —')}</option>
                      {agents.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
                    </select>
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Starts at')}</label>
                      <input
                        type="date"
                        value={formData.startsAt}
                        onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Expires at')}</label>
                      <input
                        type="date"
                        value={formData.endsAt}
                        onChange={(e) => setFormData({ ...formData, endsAt: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="ap-form-group">
                    <label className="ap-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                      />
                      {t('Active')}
                    </label>
                  </div>
                  <div className="ap-form-group">
                    <label className="ap-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.firstTimeCustomersOnly}
                        onChange={(e) => setFormData({ ...formData, firstTimeCustomersOnly: e.target.checked })}
                      />
                      {t('First-time customers only')}
                    </label>
                  </div>
                </div>
                <div className="ap-modal-ft">
                  <button className="ap-btn" onClick={closeModal}>{t('Cancel')}</button>
                  <button className="ap-btn ap-btn-primary" onClick={handleSave}>{t('Create promo')}</button>
                </div>
              </>
            )}

            {modalMode === 'edit' && selectedPromo && (
              <>
                <div className="ap-modal-hd">
                  <h2>{t('Edit promo — {code}', { code: selectedPromo.code })}</h2>
                  <button className="ap-close" onClick={closeModal}>✕</button>
                </div>
                <div className="ap-modal-body">
                  <div className="ap-form-group">
                    <label>{t('Code')}</label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      disabled
                    />
                  </div>
                  <div className="ap-form-group">
                    <label>{t('Description')}</label>
                    <input
                      type="text"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Discount')}</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.discount}
                        onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Type')}</label>
                      <select value={formData.discountType} onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}>
                        <option value="percentage">{t('Percentage (%)')}</option>
                        <option value="fixed">{t('Fixed Amount')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Minimum items')}</label>
                      <input
                        type="number"
                        min="1"
                        value={formData.minItems}
                        onChange={(e) => setFormData({ ...formData, minItems: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Max uses')}</label>
                      <input
                        type="number"
                        value={formData.maxUses}
                        onChange={(e) => setFormData({ ...formData, maxUses: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="ap-form-group">
                    <label>{t('Assign to agent')}</label>
                    <select value={formData.agentId} onChange={(e) => setFormData({ ...formData, agentId: e.target.value })}>
                      <option value="">{t('— No agent —')}</option>
                      {agents.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}
                    </select>
                  </div>
                  <div className="ap-form-row">
                    <div className="ap-form-group">
                      <label>{t('Starts at')}</label>
                      <input
                        type="date"
                        value={formData.startsAt}
                        onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
                      />
                    </div>
                    <div className="ap-form-group">
                      <label>{t('Expires at')}</label>
                      <input
                        type="date"
                        value={formData.endsAt}
                        onChange={(e) => setFormData({ ...formData, endsAt: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="ap-form-group">
                    <label className="ap-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                      />
                      {t('Active')}
                    </label>
                  </div>
                  <div className="ap-form-group">
                    <label className="ap-checkbox">
                      <input
                        type="checkbox"
                        checked={formData.firstTimeCustomersOnly}
                        onChange={(e) => setFormData({ ...formData, firstTimeCustomersOnly: e.target.checked })}
                      />
                      {t('First-time customers only')}
                    </label>
                  </div>
                </div>
                <div className="ap-modal-ft">
                  <button className="ap-btn" onClick={closeModal}>{t('Cancel')}</button>
                  <button className="ap-btn ap-btn-primary" onClick={handleSave}>{t('Save changes')}</button>
                </div>
              </>
            )}

            {modalMode === 'delete' && selectedPromo && (
              <>
                <div className="ap-modal-hd">
                  <h2>{t('Delete promo?')}</h2>
                  <button className="ap-close" onClick={closeModal}>✕</button>
                </div>
                <div className="ap-modal-body">
                  <p>{t('Are you sure you want to remove the promo code')} <strong>{selectedPromo.code}</strong>?</p>
                  <p style={{ color: '#666', fontSize: '13px', marginTop: '8px' }}>{t('This action cannot be undone.')}</p>
                </div>
                <div className="ap-modal-ft">
                  <button className="ap-btn" onClick={closeModal}>{t('Keep promo')}</button>
                  <button className="ap-btn ap-btn-danger" onClick={handleDelete}>{t('Yes, delete')}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
