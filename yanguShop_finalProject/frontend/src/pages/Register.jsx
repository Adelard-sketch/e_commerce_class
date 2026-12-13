/*
This page creates a customer account.
AI contribution: 55%; Personal effort: 45%.
I used AI to check account details during sign-up.
Helpful validation catches missing information without slowing people down.
*/

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import logo from '../assets/yangu-shop-symbol-primary.svg';
import '../styles/auth.css';
import '../styles/register.css';
import { useTranslation } from '../hooks/useTranslation';

const Logo = () => {
  const { t } = useTranslation();
  return (<div className="auth-logo">
    <img src={logo} alt={t('YanguShop')} className="logo-image" />
  </div>
);
};

// Display country names in the visitor's language from their ISO region codes.
const countryName = (isoCode, fallback, lang) => {
  try {
    const iso = String(isoCode || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(iso) || typeof Intl.DisplayNames !== 'function') return fallback;
    return new Intl.DisplayNames([lang || 'fr'], { type: 'region' }).of(iso) || fallback;
  } catch (e) {
    return fallback;
  }
};

export default function Register() {
  const { t, lang } = useTranslation();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+243'); // Default to the DR Congo
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // All world country codes
  const countryCodes = [
    { code: '+93', country: 'Afghanistan', isoCode: 'AF' },
    { code: '+355', country: 'Albania', isoCode: 'AL' },
    { code: '+213', country: 'Algeria', isoCode: 'DZ' },
    { code: '+1684', country: 'American Samoa', isoCode: 'AS' },
    { code: '+376', country: 'Andorra', isoCode: 'AD' },
    { code: '+244', country: 'Angola', isoCode: 'AO' },
    { code: '+1264', country: 'Anguilla', isoCode: 'AI' },
    { code: '+672', country: 'Antarctica', isoCode: 'AQ' },
    { code: '+1268', country: 'Antigua and Barbuda', isoCode: 'AG' },
    { code: '+54', country: 'Argentina', isoCode: 'AR' },
    { code: '+374', country: 'Armenia', isoCode: 'AM' },
    { code: '+297', country: 'Aruba', isoCode: 'AW' },
    { code: '+61', country: 'Australia', isoCode: 'AU' },
    { code: '+43', country: 'Austria', isoCode: 'AT' },
    { code: '+994', country: 'Azerbaijan', isoCode: 'AZ' },
    { code: '+1242', country: 'Bahamas', isoCode: 'BS' },
    { code: '+973', country: 'Bahrain', isoCode: 'BH' },
    { code: '+880', country: 'Bangladesh', isoCode: 'BD' },
    { code: '+1246', country: 'Barbados', isoCode: 'BB' },
    { code: '+375', country: 'Belarus', isoCode: 'BY' },
    { code: '+32', country: 'Belgium', isoCode: 'BE' },
    { code: '+501', country: 'Belize', isoCode: 'BZ' },
    { code: '+229', country: 'Benin', isoCode: 'BJ' },
    { code: '+1441', country: 'Bermuda', isoCode: 'BM' },
    { code: '+975', country: 'Bhutan', isoCode: 'BT' },
    { code: '+591', country: 'Bolivia', isoCode: 'BO' },
    { code: '+387', country: 'Bosnia and Herzegovina', isoCode: 'BA' },
    { code: '+267', country: 'Botswana', isoCode: 'BW' },
    { code: '+55', country: 'Brazil', isoCode: 'BR' },
    { code: '+246', country: 'British Indian Ocean Territory', isoCode: 'IO' },
    { code: '+673', country: 'Brunei', isoCode: 'BN' },
    { code: '+359', country: 'Bulgaria', isoCode: 'BG' },
    { code: '+226', country: 'Burkina Faso', isoCode: 'BF' },
    { code: '+257', country: 'Burundi', isoCode: 'BI' },
    { code: '+855', country: 'Cambodia', isoCode: 'KH' },
    { code: '+237', country: 'Cameroon', isoCode: 'CM' },
    { code: '+1', country: 'Canada', isoCode: 'CA' },
    { code: '+238', country: 'Cape Verde', isoCode: 'CV' },
    { code: '+1345', country: 'Cayman Islands', isoCode: 'KY' },
    { code: '+236', country: 'Central African Republic', isoCode: 'CF' },
    { code: '+235', country: 'Chad', isoCode: 'TD' },
    { code: '+56', country: 'Chile', isoCode: 'CL' },
    { code: '+86', country: 'China', isoCode: 'CN' },
    { code: '+61', country: 'Christmas Island', isoCode: 'CX' },
    { code: '+61', country: 'Cocos Islands', isoCode: 'CC' },
    { code: '+57', country: 'Colombia', isoCode: 'CO' },
    { code: '+269', country: 'Comoros', isoCode: 'KM' },
    { code: '+242', country: 'Congo', isoCode: 'CG' },
    { code: '+243', country: 'Congo (DRC)', isoCode: 'CD' },
    { code: '+682', country: 'Cook Islands', isoCode: 'CK' },
    { code: '+506', country: 'Costa Rica', isoCode: 'CR' },
    { code: '+225', country: 'Côte d\'Ivoire', isoCode: 'CI' },
    { code: '+385', country: 'Croatia', isoCode: 'HR' },
    { code: '+53', country: 'Cuba', isoCode: 'CU' },
    { code: '+599', country: 'Curaçao', isoCode: 'CW' },
    { code: '+357', country: 'Cyprus', isoCode: 'CY' },
    { code: '+420', country: 'Czech Republic', isoCode: 'CZ' },
    { code: '+45', country: 'Denmark', isoCode: 'DK' },
    { code: '+253', country: 'Djibouti', isoCode: 'DJ' },
    { code: '+1767', country: 'Dominica', isoCode: 'DM' },
    { code: '+1809', country: 'Dominican Republic', isoCode: 'DO' },
    { code: '+593', country: 'Ecuador', isoCode: 'EC' },
    { code: '+20', country: 'Egypt', isoCode: 'EG' },
    { code: '+503', country: 'El Salvador', isoCode: 'SV' },
    { code: '+240', country: 'Equatorial Guinea', isoCode: 'GQ' },
    { code: '+291', country: 'Eritrea', isoCode: 'ER' },
    { code: '+372', country: 'Estonia', isoCode: 'EE' },
    { code: '+268', country: 'Eswatini', isoCode: 'SZ' },
    { code: '+251', country: 'Ethiopia', isoCode: 'ET' },
    { code: '+500', country: 'Falkland Islands', isoCode: 'FK' },
    { code: '+298', country: 'Faroe Islands', isoCode: 'FO' },
    { code: '+679', country: 'Fiji', isoCode: 'FJ' },
    { code: '+358', country: 'Finland', isoCode: 'FI' },
    { code: '+33', country: 'France', isoCode: 'FR' },
    { code: '+594', country: 'French Guiana', isoCode: 'GF' },
    { code: '+689', country: 'French Polynesia', isoCode: 'PF' },
    { code: '+241', country: 'Gabon', isoCode: 'GA' },
    { code: '+220', country: 'Gambia', isoCode: 'GM' },
    { code: '+995', country: 'Georgia', isoCode: 'GE' },
    { code: '+49', country: 'Germany', isoCode: 'DE' },
    { code: '+233', country: 'Ghana', isoCode: 'GH' },
    { code: '+350', country: 'Gibraltar', isoCode: 'GI' },
    { code: '+30', country: 'Greece', isoCode: 'GR' },
    { code: '+299', country: 'Greenland', isoCode: 'GL' },
    { code: '+1473', country: 'Grenada', isoCode: 'GD' },
    { code: '+590', country: 'Guadeloupe', isoCode: 'GP' },
    { code: '+1671', country: 'Guam', isoCode: 'GU' },
    { code: '+502', country: 'Guatemala', isoCode: 'GT' },
    { code: '+44', country: 'Guernsey', isoCode: 'GG' },
    { code: '+224', country: 'Guinea', isoCode: 'GN' },
    { code: '+245', country: 'Guinea-Bissau', isoCode: 'GW' },
    { code: '+592', country: 'Guyana', isoCode: 'GY' },
    { code: '+509', country: 'Haiti', isoCode: 'HT' },
    { code: '+504', country: 'Honduras', isoCode: 'HN' },
    { code: '+852', country: 'Hong Kong', isoCode: 'HK' },
    { code: '+36', country: 'Hungary', isoCode: 'HU' },
    { code: '+354', country: 'Iceland', isoCode: 'IS' },
    { code: '+91', country: 'India', isoCode: 'IN' },
    { code: '+62', country: 'Indonesia', isoCode: 'ID' },
    { code: '+98', country: 'Iran', isoCode: 'IR' },
    { code: '+964', country: 'Iraq', isoCode: 'IQ' },
    { code: '+353', country: 'Ireland', isoCode: 'IE' },
    { code: '+44', country: 'Isle of Man', isoCode: 'IM' },
    { code: '+972', country: 'Israel', isoCode: 'IL' },
    { code: '+39', country: 'Italy', isoCode: 'IT' },
    { code: '+1876', country: 'Jamaica', isoCode: 'JM' },
    { code: '+81', country: 'Japan', isoCode: 'JP' },
    { code: '+44', country: 'Jersey', isoCode: 'JE' },
    { code: '+962', country: 'Jordan', isoCode: 'JO' },
    { code: '+7', country: 'Kazakhstan', isoCode: 'KZ' },
    { code: '+254', country: 'Kenya', isoCode: 'KE' },
    { code: '+686', country: 'Kiribati', isoCode: 'KI' },
    { code: '+850', country: 'North Korea', isoCode: 'KP' },
    { code: '+82', country: 'South Korea', isoCode: 'KR' },
    { code: '+965', country: 'Kuwait', isoCode: 'KW' },
    { code: '+996', country: 'Kyrgyzstan', isoCode: 'KG' },
    { code: '+856', country: 'Laos', isoCode: 'LA' },
    { code: '+371', country: 'Latvia', isoCode: 'LV' },
    { code: '+961', country: 'Lebanon', isoCode: 'LB' },
    { code: '+266', country: 'Lesotho', isoCode: 'LS' },
    { code: '+231', country: 'Liberia', isoCode: 'LR' },
    { code: '+218', country: 'Libya', isoCode: 'LY' },
    { code: '+423', country: 'Liechtenstein', isoCode: 'LI' },
    { code: '+370', country: 'Lithuania', isoCode: 'LT' },
    { code: '+352', country: 'Luxembourg', isoCode: 'LU' },
    { code: '+853', country: 'Macao', isoCode: 'MO' },
    { code: '+389', country: 'North Macedonia', isoCode: 'MK' },
    { code: '+261', country: 'Madagascar', isoCode: 'MG' },
    { code: '+265', country: 'Malawi', isoCode: 'MW' },
    { code: '+60', country: 'Malaysia', isoCode: 'MY' },
    { code: '+960', country: 'Maldives', isoCode: 'MV' },
    { code: '+223', country: 'Mali', isoCode: 'ML' },
    { code: '+356', country: 'Malta', isoCode: 'MT' },
    { code: '+692', country: 'Marshall Islands', isoCode: 'MH' },
    { code: '+596', country: 'Martinique', isoCode: 'MQ' },
    { code: '+222', country: 'Mauritania', isoCode: 'MR' },
    { code: '+230', country: 'Mauritius', isoCode: 'MU' },
    { code: '+262', country: 'Mayotte', isoCode: 'YT' },
    { code: '+52', country: 'Mexico', isoCode: 'MX' },
    { code: '+691', country: 'Micronesia', isoCode: 'FM' },
    { code: '+373', country: 'Moldova', isoCode: 'MD' },
    { code: '+377', country: 'Monaco', isoCode: 'MC' },
    { code: '+976', country: 'Mongolia', isoCode: 'MN' },
    { code: '+382', country: 'Montenegro', isoCode: 'ME' },
    { code: '+1664', country: 'Montserrat', isoCode: 'MS' },
    { code: '+212', country: 'Morocco', isoCode: 'MA' },
    { code: '+258', country: 'Mozambique', isoCode: 'MZ' },
    { code: '+95', country: 'Myanmar', isoCode: 'MM' },
    { code: '+264', country: 'Namibia', isoCode: 'NA' },
    { code: '+674', country: 'Nauru', isoCode: 'NR' },
    { code: '+977', country: 'Nepal', isoCode: 'NP' },
    { code: '+31', country: 'Netherlands', isoCode: 'NL' },
    { code: '+687', country: 'New Caledonia', isoCode: 'NC' },
    { code: '+64', country: 'New Zealand', isoCode: 'NZ' },
    { code: '+505', country: 'Nicaragua', isoCode: 'NI' },
    { code: '+227', country: 'Niger', isoCode: 'NE' },
    { code: '+234', country: 'Nigeria', isoCode: 'NG' },
    { code: '+683', country: 'Niue', isoCode: 'NU' },
    { code: '+672', country: 'Norfolk Island', isoCode: 'NF' },
    { code: '+1670', country: 'Northern Mariana Islands', isoCode: 'MP' },
    { code: '+47', country: 'Norway', isoCode: 'NO' },
    { code: '+968', country: 'Oman', isoCode: 'OM' },
    { code: '+92', country: 'Pakistan', isoCode: 'PK' },
    { code: '+680', country: 'Palau', isoCode: 'PW' },
    { code: '+970', country: 'Palestine', isoCode: 'PS' },
    { code: '+507', country: 'Panama', isoCode: 'PA' },
    { code: '+675', country: 'Papua New Guinea', isoCode: 'PG' },
    { code: '+595', country: 'Paraguay', isoCode: 'PY' },
    { code: '+51', country: 'Peru', isoCode: 'PE' },
    { code: '+63', country: 'Philippines', isoCode: 'PH' },
    { code: '+48', country: 'Poland', isoCode: 'PL' },
    { code: '+351', country: 'Portugal', isoCode: 'PT' },
    { code: '+1787', country: 'Puerto Rico', isoCode: 'PR' },
    { code: '+974', country: 'Qatar', isoCode: 'QA' },
    { code: '+262', country: 'Réunion', isoCode: 'RE' },
    { code: '+40', country: 'Romania', isoCode: 'RO' },
    { code: '+7', country: 'Russia', isoCode: 'RU' },
    { code: '+250', country: 'Rwanda', isoCode: 'RW' },
    { code: '+590', country: 'Saint Barthélemy', isoCode: 'BL' },
    { code: '+290', country: 'Saint Helena', isoCode: 'SH' },
    { code: '+1869', country: 'Saint Kitts and Nevis', isoCode: 'KN' },
    { code: '+1758', country: 'Saint Lucia', isoCode: 'LC' },
    { code: '+590', country: 'Saint Martin', isoCode: 'MF' },
    { code: '+508', country: 'Saint Pierre and Miquelon', isoCode: 'PM' },
    { code: '+1784', country: 'Saint Vincent and the Grenadines', isoCode: 'VC' },
    { code: '+685', country: 'Samoa', isoCode: 'WS' },
    { code: '+378', country: 'San Marino', isoCode: 'SM' },
    { code: '+239', country: 'São Tomé and Príncipe', isoCode: 'ST' },
    { code: '+966', country: 'Saudi Arabia', isoCode: 'SA' },
    { code: '+221', country: 'Senegal', isoCode: 'SN' },
    { code: '+381', country: 'Serbia', isoCode: 'RS' },
    { code: '+248', country: 'Seychelles', isoCode: 'SC' },
    { code: '+232', country: 'Sierra Leone', isoCode: 'SL' },
    { code: '+65', country: 'Singapore', isoCode: 'SG' },
    { code: '+1721', country: 'Sint Maarten', isoCode: 'SX' },
    { code: '+421', country: 'Slovakia', isoCode: 'SK' },
    { code: '+386', country: 'Slovenia', isoCode: 'SI' },
    { code: '+677', country: 'Solomon Islands', isoCode: 'SB' },
    { code: '+252', country: 'Somalia', isoCode: 'SO' },
    { code: '+27', country: 'South Africa', isoCode: 'ZA' },
    { code: '+211', country: 'South Sudan', isoCode: 'SS' },
    { code: '+34', country: 'Spain', isoCode: 'ES' },
    { code: '+94', country: 'Sri Lanka', isoCode: 'LK' },
    { code: '+249', country: 'Sudan', isoCode: 'SD' },
    { code: '+597', country: 'Suriname', isoCode: 'SR' },
    { code: '+47', country: 'Svalbard and Jan Mayen', isoCode: 'SJ' },
    { code: '+46', country: 'Sweden', isoCode: 'SE' },
    { code: '+41', country: 'Switzerland', isoCode: 'CH' },
    { code: '+963', country: 'Syria', isoCode: 'SY' },
    { code: '+886', country: 'Taiwan', isoCode: 'TW' },
    { code: '+992', country: 'Tajikistan', isoCode: 'TJ' },
    { code: '+255', country: 'Tanzania', isoCode: 'TZ' },
    { code: '+66', country: 'Thailand', isoCode: 'TH' },
    { code: '+670', country: 'Timor-Leste', isoCode: 'TL' },
    { code: '+228', country: 'Togo', isoCode: 'TG' },
    { code: '+690', country: 'Tokelau', isoCode: 'TK' },
    { code: '+676', country: 'Tonga', isoCode: 'TO' },
    { code: '+1868', country: 'Trinidad and Tobago', isoCode: 'TT' },
    { code: '+216', country: 'Tunisia', isoCode: 'TN' },
    { code: '+90', country: 'Turkey', isoCode: 'TR' },
    { code: '+993', country: 'Turkmenistan', isoCode: 'TM' },
    { code: '+1649', country: 'Turks and Caicos Islands', isoCode: 'TC' },
    { code: '+688', country: 'Tuvalu', isoCode: 'TV' },
    { code: '+256', country: 'Uganda', isoCode: 'UG' },
    { code: '+380', country: 'Ukraine', isoCode: 'UA' },
    { code: '+971', country: 'United Arab Emirates', isoCode: 'AE' },
    { code: '+44', country: 'United Kingdom', isoCode: 'GB' },
    { code: '+1', country: 'United States', isoCode: 'US' },
    { code: '+598', country: 'Uruguay', isoCode: 'UY' },
    { code: '+998', country: 'Uzbekistan', isoCode: 'UZ' },
    { code: '+678', country: 'Vanuatu', isoCode: 'VU' },
    { code: '+379', country: 'Vatican City', isoCode: 'VA' },
    { code: '+58', country: 'Venezuela', isoCode: 'VE' },
    { code: '+84', country: 'Vietnam', isoCode: 'VN' },
    { code: '+1284', country: 'British Virgin Islands', isoCode: 'VG' },
    { code: '+1340', country: 'U.S. Virgin Islands', isoCode: 'VI' },
    { code: '+681', country: 'Wallis and Futuna', isoCode: 'WF' },
    { code: '+212', country: 'Western Sahara', isoCode: 'EH' },
    { code: '+967', country: 'Yemen', isoCode: 'YE' },
    { code: '+260', country: 'Zambia', isoCode: 'ZM' },
    { code: '+263', country: 'Zimbabwe', isoCode: 'ZW' },
  ];

  const getPasswordStrength = (pwd) => {
    const passwordCharacters = pwd.replace(/\s/g, '');
    let score = 0;
    if (passwordCharacters.length >= 8) score++;
    if (/[a-z]/.test(passwordCharacters)) score++;
    if (/[A-Z]/.test(passwordCharacters)) score++;
    if (/[0-9]/.test(passwordCharacters)) score++;
    if (/[!@#$%^&*]/.test(passwordCharacters)) score++;
    if (passwordCharacters.length >= 12) score++;

    const levels = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong', 'Excellent'];
    const colors = ['', '#b42318', '#ef8121', '#ef8121', '#00bf63', '#226b20', '#226b20'];
    return { score, label: levels[score], color: colors[score] };
  };

  const strength = getPasswordStrength(password);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError(t('Please enter your full name'));
    if (!email.includes('@')) return setError(t('Please enter a valid email address'));
    if (!address.trim()) return setError(t('Please enter your address'));
    if (!phone) return setError(t('Please enter your phone number'));
    if (!age) return setError(t('Please select your age group'));
    if (!gender) return setError(t('Please select your gender'));
    if (strength.score < 4) return setError(t('Please choose a stronger password'));
    if (password !== confirmPassword) return setError(t('Passwords do not match'));

    setLoading(true);
    try {
      const fullPhone = countryCode + phone;
      const res = await register({ name, email, address, phone: fullPhone, password, age, gender });
      navigate('/login', {
        state: {
          message: res?.message,
          email: res?.data?.email || email,
          emailDeliveryFailed: Boolean(res?.data?.emailDeliveryFailed),
        },
      });
    } catch (err) {
      setError(err.message || t('Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page register-page">
      <div className="auth-card register-card">
        <header className="register-header">
          <Logo />
          <h2>{t('Create Account')}</h2>
          <p>{t('Set up your YanguShop profile')}</p>
        </header>

        <form className="register-form" onSubmit={submit} noValidate>
          <div className="register-columns">
            <section className="register-column">
              <div className="register-section-heading">
                <span>01</span>
                <div>
                  <h3>{t('Personal details')}</h3>
                </div>
              </div>

              <div className="form-group">
                <input
                  className="form-control"
                  placeholder={t('Full name')}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>

              <div className="form-group">
                <input
                  className="form-control"
                  placeholder={t('Email address')}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>

              <div className="form-group">
                <div className="phone-input-group">
                  <div className="custom-dropdown" ref={dropdownRef}>
                    <button
                      type="button"
                      className="country-code-select"
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                    >
                      <span className="selected-code">{countryCode}</span>
                      <span className={`dropdown-arrow ${dropdownOpen ? 'open' : ''}`}>▼</span>
                    </button>
                    {dropdownOpen && (
                      <div className="dropdown-options">
                        {countryCodes.map(({ code, country, isoCode }) => (
                          <div
                            key={code}
                            className={`dropdown-option ${code === countryCode ? 'selected' : ''}`}
                            onClick={() => {
                              setCountryCode(code);
                              setDropdownOpen(false);
                            }}
                          >
                            <span className="code">{code}</span>
                            <span className="country">{countryName(isoCode, country, lang)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <input
                    className="form-control phone-input"
                    placeholder={t('Phone number')}
                    value={phone}
                    onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                    autoComplete="tel"
                    type="tel"
                  />
                </div>
              </div>

              <div className="form-group">
                <input
                  className="form-control"
                  placeholder={t('Address (Quartier/Commune/Ville)')}
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  autoComplete="address-level2"
                />
              </div>
            </section>

            <section className="register-column">
              <div className="register-section-heading">
                <span>02</span>
                <div>
                  <h3>{t('Account details')}</h3>
                </div>
              </div>

              <div className="form-group">
                <select
                  className="form-control"
                  value={age}
                  onChange={e => setAge(e.target.value)}
                >
                  <option value="">{t('Select your age group')}</option>
                  <option value="12-17">12-17</option>
                  <option value="18-24">18-24</option>
                  <option value="25-29">25-29</option>
                  <option value="30-39">30-39</option>
                  <option value="40-49">40-49</option>
                  <option value="50-59">50-59</option>
                  <option value="60+">60+</option>
                </select>
              </div>

              <div className="form-group">
                <select
                  className="form-control"
                  value={gender}
                  onChange={e => setGender(e.target.value)}
                >
                  <option value="">{t('Select your gender')}</option>
                  <option value="male">{t('Male')}</option>
                  <option value="female">{t('Female')}</option>
                  <option value="prefer-not-to-say">{t('Prefer not to say')}</option>
                </select>
              </div>

              <div className="form-group">
                <input
                  className="form-control"
                  placeholder={t('Password')}
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                {password && (
                  <div className="password-strength-wrapper">
                    <div className="strength-bar">
                      <div style={{
                        width: `${(strength.score / 6) * 100}%`,
                        backgroundColor: strength.color,
                      }} />
                    </div>
                    <small style={{ color: strength.color }}>{t(strength.label)}</small>
                  </div>
                )}
              </div>

              <div className="form-group">
                <input
                  className="form-control"
                  placeholder={t('Confirm password')}
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </section>
          </div>

          {error && <div className="alert-error">{error}</div>}

          <div className="auth-row">
            <label>
              <input type="checkbox" required /> {t('I agree to the Terms & Privacy Policy')}
            </label>
          </div>

          <button
            type="submit"
            className="btn-auth"
            disabled={loading || strength.score < 4 || password !== confirmPassword}
          >
            {loading ? t('Creating account…') : t('Create Account')}
          </button>

          <div className="auth-footer">
            <span>{t('Already have an account?')}</span>
            <Link to="/login" className="auth-link">{t('Sign in')}</Link>
          </div>
        </form>
      </div>
    </div>
  );
}