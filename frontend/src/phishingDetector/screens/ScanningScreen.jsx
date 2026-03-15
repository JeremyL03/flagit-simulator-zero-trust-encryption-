import React from 'react';
import './ScanningScreen.css';

export default function ScanningScreen({ setScreen, emailId }) {
  
  // Transitions are handled by DetectorContainer.jsx when SCAN_COMPLETED 
  // or SCANNING_FINISHED is received from the background/content script.

  const handlePause = () => {
    console.log("⏸️ Pause clicked for email:", emailId);
    
    if (typeof chrome !== 'undefined' && chrome.storage) {
      // Use the emailId passed from DetectorContainer to track which specific 
      // scan was paused.
      const storageKey = emailId ? `paused_${emailId}` : 'general_pause';
      
      chrome.storage.local.set({ 
        [storageKey]: true,
        lastPausedEmail: emailId || null,
        scanningState: 'paused'
      }, () => {
        console.log("✅ Paused state saved.");
        setScreen("paused");
      });
    } else {
      setScreen("paused");
    }
  };

  return (
    <div className="scanning-screen-compact">
      <div className="scanning-content-compact">
        <div className="radar-compact">
          <div className="radar-circle-compact"></div>
          <div className="radar-circle-compact inner"></div>
          <div className="radar-line-compact"></div>
        </div>
        <div className="text-compact">
          <h2>FISHING FOR PHISHES...</h2>
        </div>
        
        <button 
          className="pause-button-compact"
          onClick={handlePause}
        >
          ⏸️ Pause
        </button>
      </div>
    </div>
  );
}