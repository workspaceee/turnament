import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Shell from "@/components/Shell";
import { CascadeProvider } from "@/components/Cascade";
import Tournaments from "@/pages/Tournaments";
import Dashboard from "@/pages/Dashboard";
import Teams from "@/pages/Teams";
import BracketPage from "@/pages/BracketPage";
import Matches from "@/pages/Matches";
import MatchPage from "@/pages/MatchPage";
import Servers from "@/pages/Servers";
import ServerDetail from "@/pages/ServerDetail";
import Presets from "@/pages/Presets";
import Audit from "@/pages/Audit";
import Diagnostics from "@/pages/Diagnostics";
import ShowVeto from "@/pages/ShowVeto";
import SettingsPage from "@/pages/SettingsPage";
import Overlays, { OverlayBracket, OverlayVeto, OverlayMatch } from "@/pages/Overlays";

export default function App() {
  return (
    <BrowserRouter>
      <CascadeProvider>
        <Routes>
          <Route path="/overlay/bracket/:tid" element={<OverlayBracket />} />
          <Route path="/overlay/veto/:mid" element={<OverlayVeto />} />
          <Route path="/show/veto/:mid" element={<ShowVeto />} />
          <Route path="/overlay/match/:mid" element={<OverlayMatch />} />
          <Route element={<Shell />}>
            <Route path="/" element={<Tournaments />} />
            <Route path="/t/:tid" element={<Dashboard />} />
            <Route path="/t/:tid/teams" element={<Teams />} />
            <Route path="/t/:tid/bracket" element={<BracketPage />} />
            <Route path="/t/:tid/matches" element={<Matches />} />
            <Route path="/t/:tid/settings" element={<SettingsPage />} />
            <Route path="/t/:tid/audit" element={<Audit />} />
            <Route path="/m/:mid" element={<MatchPage />} />
            <Route path="/servers" element={<Servers />} />
            <Route path="/servers/:sid" element={<ServerDetail />} />
            <Route path="/presets" element={<Presets />} />
            <Route path="/overlays" element={<Overlays />} />
            <Route path="/diagnostics" element={<Diagnostics />} />
          </Route>
        </Routes>
      </CascadeProvider>
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
    </BrowserRouter>
  );
}
