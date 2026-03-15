import { useState, useEffect } from "react";
import StartScreen from "../screens/StartScreen";
import PlatformListViewScreen from "../screens/PlatformListViewScreen";
import ScanningScreen from "../screens/ScanningScreen";
import PausedScreen from "../screens/PausedScreen";
import ThreatScreen from "../screens/ThreatScreen";
import SafeScreen from "../screens/SafeScreen";

export default function DetectorContainer({ onScreenChange }) {
  const [screen, setScreen] = useState("start");
  const [currentEmailId, setCurrentEmailId] = useState(null);
  const [platform, setPlatform] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    if (onScreenChange) onScreenChange(screen);
  }, [screen, onScreenChange]);

  // --- 1. INITIALIZATION: Restore state and identify domain ---
  useEffect(() => {
    const initializePopup = async () => {
      if (typeof chrome === "undefined" || !chrome.tabs) return;

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url) {
        setScreen("start");
        setIsInitializing(false);
        return;
      }

      // Identify Platform
      const url = tab.url;
      let detected = null;
      if (url.includes("mail.google.com")) detected = "gmail";
      else if (url.includes("outlook")) detected = "outlook";
      else if (url.includes("telegram.org")) detected = "telegram";
      else if (url.includes("teams.microsoft.com") || url.includes("teams.live.com")) detected = "teams";
      setPlatform(detected);

      const domain = new URL(url).hostname;
      const STATE_KEY = `scanningState_${domain}`;

      chrome.storage.local.get([
        "popupReason",
        "currentEmailId",
        "scanResult",
        "chatReport",
        "scanningState",
        STATE_KEY
      ], (data) => {
        const domainState = data[STATE_KEY];
        const result = data.scanResult || data.chatReport;

        setCurrentEmailId(data.currentEmailId);
        setScanResult(result);

        console.log(`[Detector] Init State: domainState=${domainState}, scanningState=${data.scanningState}`);

        // --- FIXED HIERARCHY OF SCREENS ---

        // 1. If we are actively scanning, this ALWAYS takes precedence.
        if (data.scanningState === 'scanning' || domainState === 'scanning') {
          setScreen("scanning");
        }
        // 2. THREAT CHECK: Only show threat if the result is explicitly phishing.
        else if (
          domainState === 'threat_found' ||
          (result && (result.detectedPhishing?.length > 0 || result.is_phishing === true || result.phishing === true))
        ) {
          setScreen("threat");
        }
        // 3. SAFE CHECK: Only show safe if domainState is 'safe' AND we have a valid non-phishing result.
        else if (
          domainState === 'safe' &&
          result &&
          (result.is_phishing === false || result.phishing === false)
        ) {
          setScreen("safe");
        }
        // 4. Paused
        else if (domainState === 'paused') {
          setScreen("paused");
        }
        // 5. Supported Platform but no active scan result
        else if (detected) {
          setScreen("platformList");
        }
        else {
          setScreen("start");
        }

        setIsInitializing(false);
      });
    };

    initializePopup();
  }, []);

  // --- 2. REAL-TIME UPDATES (Listening to Background/Content via Messages) ---
  useEffect(() => {
    const listener = (message) => {
      console.log("[Detector] Received Message:", message.type);

      if (message.type === "SCANNING_STARTED") {
        setScreen("scanning");
      }

      if (message.type === "SCAN_COMPLETED") {
        const result = message.scanResult;
        setScanResult(result);
        setCurrentEmailId(message.emailId);
        // Ensure score threshold or boolean is met before switching
        if (result.is_phishing || result.score > 0.4) {
          setScreen("threat");
        } else {
          setScreen("safe");
        }
      }

      if (message.type === "SCANNING_FINISHED") {
        chrome.storage.local.get(["chatReport"], (data) => {
          setScanResult(data.chatReport);
          const isPhishing = data.chatReport?.detectedPhishing?.length > 0 || data.chatReport?.is_phishing;
          setScreen(isPhishing ? "threat" : "safe");
        });
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  // --- 3. STORAGE LISTENER: Responding to direct storage sets from content.js ---
  useEffect(() => {
    const handleStorageChange = (changes, area) => {
      if (area === 'local') {
        // Handle scanning state changes
        if (changes.scanningState) {
          if (changes.scanningState.newValue === 'scanning') {
            setScreen("scanning");
          }
        }

        // Handle direct scan result updates
        if (changes.scanResult && changes.scanResult.newValue) {
          const result = changes.scanResult.newValue;
          setScanResult(result);
          if (result.is_phishing || result.score > 0.4) {
            setScreen("threat");
          } else {
            setScreen("safe");
          }
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, []);

  if (isInitializing) return <div style={{ height: "450px", background: "#0a1a2f" }}></div>;

  // --- 4. RENDER LOGIC ---
  const screens = {
    scanning: <ScanningScreen setScreen={setScreen} emailId={currentEmailId} />,
    paused: <PausedScreen setScreen={setScreen} />,
    threat: <ThreatScreen setScreen={setScreen} scanResult={scanResult} emailId={currentEmailId} />,
    safe: <SafeScreen setScreen={setScreen} scanResult={scanResult} />,
    platformList: <PlatformListViewScreen setScreen={setScreen} platform={platform} />,
    start: <StartScreen setScreen={setScreen} />
  };

  return (
    <div className="detector-container" style={{ minHeight: "450px" }}>
      {screens[screen] || screens.start}
    </div>
  );
}