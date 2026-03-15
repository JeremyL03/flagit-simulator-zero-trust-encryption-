import React, { useState, useEffect } from "react";
import DetectorContainer from "./components/DetectorContainer";
import "./styles/popup.css";

export default function PopupApp() {
  const [currentScreen, setCurrentScreen] = useState("start");

  const getPopupSize = () => {
    switch (currentScreen) {
      case "scanning":
      case "paused":
        return { width: "360px", height: "70px" }; 
      case "threat":
        return { width: "360px", height: "600px" }; 
      case "safe":
      case "platformList":
      case "start":
      default:
        return { width: "360px", height: "460px" };
    }
  };

  const size = getPopupSize();

  // Handle Chrome Popup Resizing
  useEffect(() => {
    // 1. Reset document/body defaults
    document.documentElement.style.margin = "0";
    document.documentElement.style.padding = "0";
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    
    // 2. Apply dynamic dimensions
    document.documentElement.style.width = size.width;
    document.documentElement.style.height = size.height;
    document.body.style.width = size.width;
    document.body.style.height = size.height;

    // 3. Prevent scroll jumping during transitions
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }, [size]); // Re-runs whenever the screen changes

  const handleScreenChange = (screen) => {
    console.log("📢 PopupApp screen change:", screen);
    setCurrentScreen(screen);
  };

  return (
    <div style={{ 
      width: size.width,
      height: size.height,
      backgroundColor: "#0a1a2f",
      overflow: "hidden", 
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column"
    }}>
      <DetectorContainer onScreenChange={handleScreenChange} />
    </div>
  );
}