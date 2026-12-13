/*
This page presents shop performance reports.
AI contribution: 88%; Personal effort: 12%.
AI helped me shape shop activity into readable reports.
Good reports turn raw totals into a clear picture of performance.
*/

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import './AdminReports.css';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as ReTooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend as ReLegend,
} from 'recharts';
import { formatMoney } from '../utils/money';
import { fetchAllPages } from '../services/admin.service';
import { LOW_STOCK_THRESHOLD } from '../constants/catalog';
import { useTranslation } from '../hooks/useTranslation';
import { Download } from 'lucide-react';

const CHART_COLORS = ['#053262', '#226b20', '#ef8121', '#b42318', '#64748b'];

export default function AdminReports() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reportType, setReportType] = useState('sales');
  const [dateRange, setDateRange] = useState('month');
  // CDF and USD are reported separately: amounts in different currencies are never added together.
  const [reportCurrency, setReportCurrency] = useState('USD');
  const money = (value) => formatMoney(value || 0, reportCurrency);
  const [reportData, setReportData] = useState({
    title: 'Loading',
    totalRevenue: 0,
    totalOrders: 0,
    topProducts: [],
    salesByDay: [],
    orderStatusChart: [],
    topCustomers: [],
    categoryPerformance: [],
    paymentMethods: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
    setLoading(true);
    generateReport();
  }, [user, navigate, reportType, dateRange, reportCurrency]);

  const generateReport = async () => {
    setLoading(true);
    try {
      const [orders, payments, agents, products] = await Promise.all([
        fetchAllPages('/orders', 'orders'),
        fetchAllPages('/payments', 'payments'),
        fetchAllPages('/agents', 'data'),
        fetchAllPages('/admin/products', 'data'),
      ]);

      const since = {
        week: Date.now() - 7 * 864e5,
        month: new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime(),
        quarter: new Date(new Date().getFullYear(), Math.floor(new Date().getMonth() / 3) * 3, 1).getTime(),
        year: new Date(new Date().getFullYear(), 0, 1).getTime(),
      }[dateRange] || 0;
      const inScope = (row) => (row.currency || 'USD') === reportCurrency && new Date(row.createdAt).getTime() >= since;
      generateRealReport(orders.filter(inScope), payments.filter(inScope), agents, products);
    } catch (err) {
      console.error('Error generating report:', err);
      setReportData({ title: 'Error Loading Report', error: true });
    } finally {
      setLoading(false);
    }
  };

  const generateRealReport = (orders, payments, agents, products) => {
    const reports = {};

    // ━━━ SALES REPORT ━━━
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.total ?? o.totalAmount) || 0), 0);
    const totalOrders = orders.length;
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const topProducts = products
      .map(p => ({
        name: p.name,
        sales: orders.filter(o => o.items?.some(i => i.productId === p._id)).length,
        revenue: orders
          .filter(o => o.items?.some(i => i.productId === p._id))
          .reduce((sum, o) => sum + (Number(o.total ?? o.totalAmount) || 0), 0),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const salesByDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => ({
      day,
      sales: orders.filter(o => {
        const date = new Date(o.createdAt);
        return date.toLocaleDateString('en-US', { weekday: 'short' }) === day;
      }).length,
    }));

    reports.sales = {
      title: 'Sales Report',
      totalRevenue,
      totalOrders,
      averageOrderValue,
      growth: (() => {
        // Revenue in the last 30 days compared with the 30 days before.
        const now = Date.now();
        const day = 24 * 60 * 60 * 1000;
        const sumBetween = (from, to) => orders
          .filter((o) => { const t = new Date(o.createdAt).getTime(); return t >= from && t < to; })
          .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
        const current = sumBetween(now - 30 * day, now + 1);
        const previous = sumBetween(now - 60 * day, now - 30 * day);
        if (!previous) return current > 0 ? 'New' : '0%';
        const pct = ((current - previous) / previous) * 100;
        return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      })(),
      topProducts: topProducts || [],
      salesByDay: salesByDay || [],
    };

    // ━━━ ORDERS REPORT ━━━
    const pendingOrders = orders.filter(o => o.status === 'pending').length;
    const processingOrders = orders.filter(o => o.status === 'processing').length;
    const shippedOrders = orders.filter(o => o.status === 'shipped').length;
    const deliveredOrders = orders.filter(o => o.status === 'delivered').length;
    const cancelledOrders = orders.filter(o => o.status === 'cancelled').length;

    const orderStatusChart = [
      { status: 'Delivered', count: deliveredOrders, percentage: totalOrders > 0 ? ((deliveredOrders / totalOrders) * 100).toFixed(1) : 0 },
      { status: 'Shipped', count: shippedOrders, percentage: totalOrders > 0 ? ((shippedOrders / totalOrders) * 100).toFixed(1) : 0 },
      { status: 'Processing', count: processingOrders, percentage: totalOrders > 0 ? ((processingOrders / totalOrders) * 100).toFixed(1) : 0 },
      { status: 'Pending', count: pendingOrders, percentage: totalOrders > 0 ? ((pendingOrders / totalOrders) * 100).toFixed(1) : 0 },
      { status: 'Cancelled', count: cancelledOrders, percentage: totalOrders > 0 ? ((cancelledOrders / totalOrders) * 100).toFixed(1) : 0 },
    ];

    reports.orders = {
      title: 'Orders Report',
      totalOrders,
      pendingOrders,
      processingOrders,
      shippedOrders,
      deliveredOrders,
      cancelledOrders,
      averageProcessingTime: (() => {
        const done = orders.filter((o) => o.status === 'delivered' && o.createdAt && o.updatedAt);
        if (!done.length) return '—';
        const hours = done.reduce((sum, o) => sum + (new Date(o.updatedAt) - new Date(o.createdAt)), 0) / done.length / 36e5;
        return hours >= 48 ? t('{n} days', { n: (hours / 24).toFixed(1) }) : t('{n} hours', { n: hours.toFixed(1) });
      })(),
      orderStatusChart: orderStatusChart || [],
    };

    // ━━━ CUSTOMERS REPORT ━━━
    const customerKey = (o) => (o.user && typeof o.user === 'object' ? o.user._id : o.user) || o.customerId;
    const uniqueCustomers = [...new Set(orders.map(customerKey).filter(Boolean))];
    const totalCustomers = uniqueCustomers.length;
    const topCustomers = uniqueCustomers
      .map(id => {
        const customerOrders = orders.filter(o => customerKey(o) === id);
        return {
          name: customerOrders[0]?.user?.name || customerOrders[0]?.customerName || 'Unknown',
          orders: customerOrders.length,
          spent: customerOrders.reduce((sum, o) => sum + (Number(o.total ?? o.totalAmount) || 0), 0),
        };
      })
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5);

    reports.customers = {
      title: 'Customers Report',
      totalCustomers,
      newCustomers: uniqueCustomers.filter((id) => {
        const first = Math.min(...orders.filter((o) => customerKey(o) === id).map((o) => new Date(o.createdAt).getTime()));
        return Date.now() - first <= 30 * 24 * 60 * 60 * 1000;
      }).length,
      returningCustomers: uniqueCustomers.filter((id) => orders.filter((o) => customerKey(o) === id).length > 1).length,
      customerRetentionRate: totalCustomers > 0
        ? ((uniqueCustomers.filter((id) => orders.filter((o) => customerKey(o) === id).length > 1).length / totalCustomers) * 100).toFixed(1) + '%'
        : '0%',
      averageCustomerValue: totalCustomers > 0 ? totalRevenue / totalCustomers : 0,
      topCustomers: topCustomers || [],
    };

    // ━━━ PRODUCTS REPORT ━━━
    const activeProducts = products.filter(p => p.isActive !== false && p.status !== 'inactive').length;
    const lowStockProducts = products.filter(p => (p.stock || 0) > 0 && (p.stock || 0) <= LOW_STOCK_THRESHOLD).length;
    const outOfStockProducts = products.filter(p => (p.stock || 0) <= 0).length;

    reports.products = {
      title: 'Products Report',
      totalProducts: products.length,
      activeProducts,
      lowStockProducts,
      outOfStockProducts,
      categoryPerformance: (() => {
        const byCategory = {};
        products.forEach((p) => {
          const c = p.category || 'Uncategorised';
          byCategory[c] = byCategory[c] || { category: c, products: 0, sales: 0, revenue: 0 };
          byCategory[c].products += 1;
        });
        const productCategory = Object.fromEntries(products.map((p) => [p._id, p.category || 'Uncategorised']));
        orders.forEach((o) => (o.items || []).forEach((i) => {
          const c = productCategory[i.productId || i.product?._id] || i.category;
          if (!c || !byCategory[c]) return;
          byCategory[c].sales += Number(i.quantity || i.qty || 1);
          byCategory[c].revenue += (Number(i.price) || 0) * Number(i.quantity || i.qty || 1);
        }));
        return Object.values(byCategory).sort((x, y) => y.revenue - x.revenue);
      })(),
    };

    // ━━━ PAYMENTS REPORT ━━━
    const successfulPayments = payments.filter(p => p.status === 'paid' || p.status === 'completed').length;
    const failedPayments = payments.filter(p => p.status === 'failed').length;
    const totalValueProcessed = payments.filter(p => p.status === 'paid' || p.status === 'completed').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    reports.payments = {
      title: 'Payments Report',
      totalTransactions: payments.length,
      successfulPayments,
      failedPayments,
      totalValueProcessed,
      successRate: payments.length > 0 ? ((successfulPayments / payments.length) * 100).toFixed(1) + '%' : '0%',
      paymentMethods: (() => {
        const groups = {};
        payments.forEach((p) => {
          const raw = String(p.method || 'other').toLowerCase();
          const label = raw === 'card' ? 'Card' : ['mobile', 'mtn', 'airtel', 'mpesa', 'orange', 'mobilemoneyuganda', 'mobilemoneyfranco'].includes(raw) ? 'Mobile Money' : raw.charAt(0).toUpperCase() + raw.slice(1);
          groups[label] = groups[label] || { method: label, count: 0, revenue: 0 };
          groups[label].count += 1;
          groups[label].revenue += Number(p.amount) || 0;
        });
        return Object.values(groups).map((g) => ({
          ...g,
          percentage: payments.length ? Number(((g.count / payments.length) * 100).toFixed(1)) : 0,
        }));
      })(),
    };

    setReportData(reports[reportType] || reports.sales);
  };

  const handleExportPDF = () => {
    // Uses the browser's print dialog, which offers "Save as PDF".
    window.print();
  };

  const handleExportCSV = () => {
    if (!reportData) return;
    const rows = [['Field', 'Value']];
    Object.entries(reportData).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((entry, i) => {
          Object.entries(entry || {}).forEach(([k, v]) => rows.push([`${key}[${i}].${k}`, v]));
        });
      } else if (value === null || typeof value !== 'object') {
        rows.push([key, value]);
      }
    });
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yangushop-${reportType}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="admin-reports loading">{t('Loading report…')}</div>;
  }

  return (
    <div className="admin-reports">
      {/* Header */}
      <div className="reports-header">
        <div className="header-content">
          <h1>{t('Reports & Analytics')}</h1>
          <p>{t('Track business performance and insights')}</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={handleExportPDF}>
            <Download size={16} aria-hidden="true" />
            {t('Export PDF')}
          </button>
          <button className="btn btn-secondary" onClick={handleExportCSV}>
            <Download size={16} aria-hidden="true" />
            {t('Export CSV')}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="reports-controls">
        <div className="control-group">
          <label>{t('Report Type:')}</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
            <option value="sales">{t('Sales Report')}</option>
            <option value="orders">{t('Orders Report')}</option>
            <option value="customers">{t('Customers Report')}</option>
            <option value="products">{t('Products Report')}</option>
            <option value="payments">{t('Payments Report')}</option>
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="report-currency">{t('Currency:')}</label>
          <select id="report-currency" value={reportCurrency} onChange={(e) => setReportCurrency(e.target.value)}>
            <option value="USD">USD</option>
            <option value="CDF">CDF</option>
          </select>
        </div>

        <div className="control-group">
          <label>{t('Date Range:')}</label>
          <select value={dateRange} onChange={(e) => setDateRange(e.target.value)}>
            <option value="week">{t('Last 7 Days')}</option>
            <option value="month">{t('This Month')}</option>
            <option value="quarter">{t('This Quarter')}</option>
            <option value="year">{t('This Year')}</option>
            <option value="all">{t('All Time')}</option>
          </select>
        </div>

        <button className="btn btn-primary" onClick={generateReport} disabled={loading}>
          {loading ? t('Generating...') : t('Refresh Report')}
        </button>
      </div>

      {/* Report Content */}
      <div className="report-container">
        <div className="report-title">
          <h2>{t(reportData.title)} ({reportCurrency})</h2>
          <span className="report-date">
            {dateRange === 'week' && t('Last 7 Days')}
            {dateRange === 'month' && t('This Month')}
            {dateRange === 'quarter' && t('This Quarter')}
            {dateRange === 'year' && t('This Year')}
            {dateRange === 'all' && t('All Time')}
          </span>
        </div>

        {/* Key Metrics */}
        <div className="metrics-grid">
          {reportType === 'sales' && (
            <>
              <div className="metric-card">
                <h3>{t('Total Revenue')}</h3>
                <p className="metric-value">{money(reportData.totalRevenue)}</p>
                <span className="metric-growth" title={t('Revenue in the last 30 days vs the 30 days before')}>{t('{growth} vs previous 30 days', { growth: reportData.growth })}</span>
              </div>
              <div className="metric-card">
                <h3>{t('Total Orders')}</h3>
                <p className="metric-value">{reportData.totalOrders}</p>
                <span className="metric-subtext">{t('orders processed')}</span>
              </div>
              <div className="metric-card">
                <h3>{t('Avg Order Value')}</h3>
                <p className="metric-value">{money(reportData.averageOrderValue)}</p>
                <span className="metric-subtext">{t('per transaction')}</span>
              </div>
            </>
          )}

          {reportType === 'orders' && (
            <>
              <div className="metric-card">
                <h3>{t('Total Orders')}</h3>
                <p className="metric-value">{reportData.totalOrders}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Delivered')}</h3>
                <p className="metric-value">{reportData.deliveredOrders}</p>
                <span className="metric-subtext">{t('completed')}</span>
              </div>
              <div className="metric-card">
                <h3>{t('Avg Processing Time')}</h3>
                <p className="metric-value">{reportData.averageProcessingTime}</p>
              </div>
            </>
          )}

          {reportType === 'customers' && (
            <>
              <div className="metric-card">
                <h3>{t('Total Customers')}</h3>
                <p className="metric-value">{reportData.totalCustomers}</p>
              </div>
              <div className="metric-card">
                <h3>{t('New Customers')}</h3>
                <p className="metric-value">{reportData.newCustomers}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Retention Rate')}</h3>
                <p className="metric-value">{reportData.customerRetentionRate}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Avg Customer Value')}</h3>
                <p className="metric-value">{money(reportData.averageCustomerValue)}</p>
              </div>
            </>
          )}

          {reportType === 'products' && (
            <>
              <div className="metric-card">
                <h3>{t('Total Products')}</h3>
                <p className="metric-value">{reportData.totalProducts}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Active')}</h3>
                <p className="metric-value">{reportData.activeProducts}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Low Stock')}</h3>
                <p className="metric-value">{reportData.lowStockProducts}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Out of Stock')}</h3>
                <p className="metric-value">{reportData.outOfStockProducts}</p>
              </div>
            </>
          )}

          {reportType === 'payments' && (
            <>
              <div className="metric-card">
                <h3>{t('Total Transactions')}</h3>
                <p className="metric-value">{reportData.totalTransactions}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Successful')}</h3>
                <p className="metric-value">{reportData.successfulPayments}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Success Rate')}</h3>
                <p className="metric-value">{reportData.successRate}</p>
              </div>
              <div className="metric-card">
                <h3>{t('Total Value')}</h3>
                <p className="metric-value">{money(reportData.totalValueProcessed)}</p>
              </div>
            </>
          )}
        </div>

        {/* Charts */}
        <div className="report-charts">
          {reportType === 'sales' && reportData.salesByDay && (
            <div className="chart-card">
              <h3>{t('Sales by Day')}</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={reportData.salesByDay} margin={{ top: 8, right: 12, left: 0, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.06} vertical={false} />
                  <XAxis dataKey="day" tickFormatter={(d) => t(d)} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <ReTooltip labelFormatter={(d) => t(d)} />
                  <Line type="monotone" dataKey="sales" stroke="#053262" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {reportType === 'orders' && reportData.orderStatusChart && (
            <div className="chart-card">
              <h3>{t('Order Status Distribution')}</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={reportData.orderStatusChart}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={36}
                    paddingAngle={4}
                    label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                  >
                    {(reportData?.orderStatusChart || []).map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <ReTooltip formatter={(value) => [value, 'Orders']} />
                  <ReLegend layout="horizontal" verticalAlign="bottom" align="center" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Detailed Tables */}
        <div className="details-grid">
          {reportType === 'sales' && (
            <>
              <div className="detail-section">
                <h3>{t('Top Products')}</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Product Name')}</th>
                      <th>{t('Sales')}</th>
                      <th>{t('Revenue')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reportData?.topProducts || []).map((product, idx) => (
                      <tr key={idx}>
                        <td>{product.name}</td>
                        <td>{product.sales}</td>
                        <td>{money(product.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {reportType === 'orders' && (
            <div className="detail-section">
              <h3>{t('Order Status Distribution')}</h3>
              <div className="status-bars">
                {(reportData?.orderStatusChart || []).map((item, idx) => (
                  <div key={idx} className="status-bar">
                    <div className="bar-label">
                      <span>{item.status}</span>
                      <span>{item.count} ({item.percentage}%)</span>
                    </div>
                    <div className="bar-container">
                      <div
                        className={`bar-fill ${item.status.toLowerCase()}`}
                        style={{ width: `${item.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reportType === 'customers' && (
            <div className="detail-section">
              <h3>{t('Top Customers')}</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('Customer Name')}</th>
                    <th>{t('Orders')}</th>
                    <th>{t('Total Spent')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(reportData?.topCustomers || []).map((customer, idx) => (
                    <tr key={idx}>
                      <td>{customer.name}</td>
                      <td>{customer.orders}</td>
                      <td>{money(customer.spent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'products' && (
            <div className="detail-section">
              <h3>{t('Category Performance')}</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('Category')}</th>
                    <th>{t('Products')}</th>
                    <th>{t('Sales')}</th>
                    <th>{t('Revenue')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(reportData?.categoryPerformance || []).map((category, idx) => (
                    <tr key={idx}>
                      <td>{category.category}</td>
                      <td>{category.products}</td>
                      <td>{category.sales}</td>
                      <td>{money(category.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'payments' && (
            <div className="detail-section">
              <h3>{t('Payment Methods Breakdown')}</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('Payment Method')}</th>
                    <th>{t('Transactions')}</th>
                    <th>{t('Revenue')}</th>
                    <th>{t('Percentage')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(reportData?.paymentMethods || []).map((method, idx) => (
                    <tr key={idx}>
                      <td>{method.method}</td>
                      <td>{method.count}</td>
                      <td>{money(method.revenue)}</td>
                      <td>{method.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
