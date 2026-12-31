import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { AudioSettingsProvider } from "./settings/AudioSettings";
import "./style.css";
import "./play/play.css";
import "./bag/bag.css";
import "./collection/collection.css";
import "./collection/collectionActions.css";
import "./collection/partyPresets.css";
import "./upgrades/upgrade-tabs.css";
import "./upgrades/upgrades.css";
import "./upgrades/item-nature.css";
import "./upgrades/equipment.css";
import "./upgrades/transformation.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("previewHome")) {
  void import("./auth/dev/HomeStudy").then(({ HomeStudy }) => {
    root.render(<React.StrictMode><HomeStudy /></React.StrictMode>);
  });
} else if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("previewBattle")) {
  void import("./battles/dev/BattleScreenPreview").then(({ BattleScreenPreview }) => {
    root.render(<React.StrictMode><AudioSettingsProvider><BattleScreenPreview /></AudioSettingsProvider></React.StrictMode>);
  });
} else {
  root.render(<React.StrictMode><App /></React.StrictMode>);
}
