import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useEffect } from "react";

import {
  About,
  Contact,
  Hero,
  Navbar,
  Tech,
  Works,
  StarsCanvas,
} from "./components";
import SpatialHUD from "./components/layout/SpatialHUD";
import { config } from "./constants/config";
import TaxCalculator from "./pages/TaxCalculator";
import Speed from "./pages/Speed";
import StudyPlanner from "./pages/StudyPlanner";
import GradeFlow from "./pages/GradeFlow";
import ResumeScreener from "./pages/ResumeScreener";
import Pulse from "./pages/Pulse";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import { AuthProvider } from "./context/AuthContext";
import {
  ExperienceProvider,
} from "./context/ExperienceContext";
import ProtectedRoute from "./components/ProtectedRoute";

const HomeExperience = () => {
  return (
    <div className="bg-primary relative z-0 min-h-screen overflow-x-clip">
      <StarsCanvas
        mode="tunnel"
        className="pointer-events-none fixed inset-0 z-0 h-screen w-screen"
      />
      <Navbar />
      <SpatialHUD />

      <div className="relative z-10">
        <div className="relative bg-hero-pattern bg-cover bg-center bg-no-repeat">
          <Hero />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[#050816]" />
        </div>
        <About />
        <Tech />
        <Works />
        <Contact />
      </div>
    </div>
  );
};

const App = () => {
  useEffect(() => {
    if (document.title !== config.html.title) {
      document.title = config.html.title;
    }
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <ExperienceProvider>
          <Routes>
            <Route path="/" element={<HomeExperience />} />
            <Route path="/login" element={<Login />} />
            <Route path="/tax-calculator" element={<TaxCalculator />} />
            <Route path="/speed" element={<Speed />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/study-planner"
              element={
                <ProtectedRoute>
                  <StudyPlanner />
                </ProtectedRoute>
              }
            />
            <Route path="/grade-flow" element={<GradeFlow />} />
            <Route path="/resume-screener" element={<ResumeScreener />} />
            <Route path="/pulse" element={<Pulse />} />
          </Routes>
        </ExperienceProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
