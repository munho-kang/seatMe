import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import CriteriaGate from './components/CriteriaGate'
import LandingPage from './pages/LandingPage'
import VersionChoicePage from './pages/VersionChoicePage'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import PrivacyPage from './pages/PrivacyPage'
import OnboardingPage from './pages/OnboardingPage'
import HomePage from './pages/HomePage'
import FlightSearchPage from './pages/FlightSearchPage'
import FlightResultsPage from './pages/FlightResultsPage'
import TripSettingPage from './pages/TripSettingPage'
import SeatAnalysisPage from './pages/SeatAnalysisPage'
import RecommendPage from './pages/RecommendPage'
import ComparePage from './pages/ComparePage'
import SeatDetailPage from './pages/SeatDetailPage'
import SeatMapPage from './pages/SeatMapPage'
import MyTripsPage from './pages/MyTripsPage'
import MyPage from './pages/MyPage'
import SeatProfileEditPage from './pages/SeatProfileEditPage'
import GroupLobbyPage from './pages/GroupLobbyPage'
import GroupPreferencePage from './pages/GroupPreferencePage'
import GroupJoinPage from './pages/GroupJoinPage'
import GroupSentPage from './pages/GroupSentPage'
import GroupAnalyzingPage from './pages/GroupAnalyzingPage'
import GroupResultPage from './pages/GroupResultPage'
import GroupSeatMapPage from './pages/GroupSeatMapPage'
import { hasAccountProfile } from './seatProfile'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<VersionChoicePage />} />
        <Route path="/start" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        {/* 네이버 로그인을 마치면 서버가 여기로 보낸다. 계정에 취향이 있으면 홈, 없으면 취향 만들기 */}
        <Route path="/login/done" element={<Navigate to={hasAccountProfile() ? '/home' : '/onboarding'} replace />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/password-reset" element={<SignupPage reset />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/flight" element={<FlightSearchPage />} />
        <Route path="/flight/results" element={<FlightResultsPage />} />
        <Route path="/flight/trip" element={<TripSettingPage />} />
        {/* 취향에 기준이 하나도 없으면 아래 화면 대신 "취향을 골라 주세요"를 보여 준다 */}
        <Route element={<CriteriaGate />}>
          <Route path="/recommend/analyzing" element={<SeatAnalysisPage />} />
          <Route path="/recommend" element={<RecommendPage />} />
          <Route path="/recommend/compare" element={<ComparePage />} />
          <Route path="/recommend/map" element={<SeatMapPage />} />
          <Route path="/recommend/seat" element={<SeatDetailPage />} />
        </Route>
        <Route path="/trips" element={<MyTripsPage />} />
        <Route path="/my" element={<MyPage />} />
        <Route path="/my/profile" element={<SeatProfileEditPage />} />
        {/* 함께 좌석 찾기 */}
        <Route path="/group" element={<GroupLobbyPage />} />
        <Route path="/group/preference" element={<GroupPreferencePage />} />
        <Route path="/group/join" element={<GroupJoinPage />} />
        {/* 초대 링크 (예: /g/ZE215-7QX2) */}
        <Route path="/g/:link" element={<GroupJoinPage />} />
        <Route path="/group/sent" element={<GroupSentPage />} />
        <Route path="/group/analyzing" element={<GroupAnalyzingPage />} />
        <Route path="/group/result" element={<GroupResultPage />} />
        <Route path="/group/map" element={<GroupSeatMapPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
