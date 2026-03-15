// src/screens/SafeScreen.jsx
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCircleCheck,
  faArrowLeft,
  faShieldHalved,
  faCircleExclamation
} from '@fortawesome/free-solid-svg-icons';
import './SafeScreen.css';

export default function SafeScreen({ setScreen, scanResult }) {
  // Identify the Platform
  const platform = scanResult?.platform || "unknown";
  const isEmail = platform === "gmail" || platform === "outlook";
  const isChatBatch = platform === 'telegram' || platform === 'teams';

  const riskScore = scanResult?.score !== undefined ? Math.round(scanResult.score * 100) : 0;
  const auth = scanResult?.auth_check || { spf_status: 'Unknown', dmarc_policy: 'Unknown' };

  // Premium default safe insights
  const insights = (scanResult?.reasons && scanResult.reasons.length > 0)
    ? scanResult.reasons
    : [
      "No malicious behavioral signatures detected.",
      "Sender identity parameters are within normal thresholds.",
      "Content structural analysis matches safe communication patterns."
    ];

  const handleBack = () => {
    if (typeof chrome !== "undefined" && chrome.storage) {
      chrome.storage.local.remove(["popupReason", "chatReport", "scanResult"], () => {
        setScreen('platformList');
      });
    } else {
      setScreen('platformList');
    }
  };

  return (
    <div className="safe-screen">
      <div className="header">
        <div className="logo-container">
          <div className="logo-box safe-box">
            <img src="/icons/flagit-logo.png" alt="FlagIt" />
          </div>
          <div className="logo-text">
            <h1>FlagIt</h1>
            <div className="status-badge-container">
              <p className="text-green">Clean Scan: {riskScore}% Risk</p>
              <span className="confidence-badge safe">
                Verified Safe
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="main-content">
        <div className="safe-container">
          <div className="safe-icon">
            <FontAwesomeIcon icon={faCircleCheck} />
          </div>

          {/* Dynamic Title based on Platform */}
          <h2>{isEmail ? "SECURE EMAIL" : (isChatBatch ? "SECURE CHAT" : "NO THREATS DETECTED")}</h2>

          <p className="status-text">
            Our AI ensemble verified this content. No social engineering or malicious signatures were found.
          </p>
        </div>

        <div className="safe-details">
          <h3 className="insights-title">Security Insights</h3>
          {insights.map((insight, index) => (
            <div className="safe-item" key={index}>
              <span className="dot-green"></span>
              <p>{insight}</p>
            </div>
          ))}
        </div>

        {/* Only show SPF/DMARC if it is an email platform */}
        {isEmail && auth.spf_status !== 'Unknown' && (
          <div className="auth-status-box">
            <div className="auth-item">
              <FontAwesomeIcon
                icon={auth.spf_status === 'Pass' ? faShieldHalved : faCircleExclamation}
                className={auth.spf_status === 'Pass' ? 'icon-green' : 'icon-yellow'}
              />
              <span>SPF: {auth.spf_status}</span>
            </div>
            <div className="auth-item">
              <FontAwesomeIcon
                icon={auth.dmarc_policy !== 'Unknown' && auth.dmarc_policy !== 'None' ? faShieldHalved : faCircleExclamation}
                className={auth.dmarc_policy !== 'Unknown' && auth.dmarc_policy !== 'None' ? 'icon-green' : 'icon-yellow'}
              />
              <span>DMARC: {auth.dmarc_policy}</span>
            </div>
          </div>
        )}
      </div>

      <div className="actions">
        <button className="btn-secondary-safe" onClick={handleBack}>
          <FontAwesomeIcon icon={faArrowLeft} style={{ marginRight: '8px' }} />
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}