import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

const CommunityPage = lazy(() =>
  import('@/features/chat/presentation/pages/community-page').then((module) => ({
    default: module.CommunityPage,
  }))
);

const StudioPage = lazy(() =>
  import('@/features/studio/presentation/pages/studio-page').then((module) => ({
    default: module.StudioPage,
  }))
);

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Routes>
        <Route path="/" element={<Navigate to="/antapps" replace />} />
        <Route path="/atlas" element={<CommunityPage />} />
        <Route path="/atlas/addons" element={<CommunityPage />} />
        <Route path="/atlas/addons/:section" element={<CommunityPage />} />
        <Route path="/ai" element={<Navigate to="/atlas" replace />} />
        <Route path="/ai/*" element={<LegacyAiRedirect />} />
        <Route path="/ai-center" element={<Navigate to="/atlas" replace />} />
        <Route path="/command-center" element={<Navigate to="/atlas" replace />} />
        <Route path="/antapps" element={<CommunityPage />} />
        <Route path="/applications" element={<Navigate to="/antapps" replace />} />
        <Route path="/applications&activities" element={<Navigate to="/antapps" replace />} />
        <Route path="/apps" element={<Navigate to="/antapps" replace />} />
        <Route path="/app-directory" element={<Navigate to="/antapps" replace />} />
        <Route path="/shop" element={<CommunityPage />} />
        <Route path="/store" element={<Navigate to="/shop" replace />} />
        <Route path="/quests" element={<CommunityPage />} />
        <Route path="/quest" element={<Navigate to="/quests" replace />} />
        <Route path="/friends" element={<CommunityPage />} />
        <Route path="/message-requests" element={<CommunityPage />} />
        <Route path="/notifications" element={<CommunityPage />} />
        <Route path="/calendar" element={<CommunityPage />} />
        <Route path="/assignments" element={<CommunityPage />} />
        <Route path="/calls" element={<CommunityPage />} />
        <Route path="/colonies" element={<CommunityPage />} />
        <Route path="/messages" element={<CommunityPage />} />
        <Route path="/invite/:inviteCode" element={<CommunityPage />} />
        <Route path="/invite" element={<CommunityPage />} />
        <Route path="/family-pair" element={<CommunityPage />} />
        <Route path="/channels/@me/:channelId?" element={<CommunityPage />} />
        <Route path="/channels/:colonyId?/:channelId?" element={<CommunityPage />} />
        <Route path="/redirect" element={<OAuthRedirectRoute />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route path="*" element={<Navigate to="/antapps" replace />} />
      </Routes>
    </Suspense>
  );
}

function OAuthRedirectRoute() {
  const { search } = useLocation();
  return <Navigate to={`/antapps${search}`} replace />;
}

function LegacyAiRedirect() {
  const { pathname, search, hash } = useLocation();
  const suffix = pathname.slice('/ai'.length);
  return <Navigate to={`/atlas${suffix}${search}${hash}`} replace />;
}
