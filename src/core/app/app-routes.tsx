import { Navigate, Route, Routes } from 'react-router-dom';
import { CommunityPage } from '@/features/chat/presentation/pages/community-page';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/applications" replace />} />
      <Route path="/ai" element={<CommunityPage />} />
      <Route path="/ai/addons" element={<CommunityPage />} />
      <Route path="/ai/addons/:section" element={<CommunityPage />} />
      <Route path="/ai-center" element={<Navigate to="/ai" replace />} />
      <Route path="/command-center" element={<Navigate to="/ai" replace />} />
      <Route path="/applications" element={<CommunityPage />} />
      <Route path="/applications&activities" element={<Navigate to="/applications" replace />} />
      <Route path="/apps" element={<Navigate to="/applications" replace />} />
      <Route path="/app-directory" element={<Navigate to="/applications" replace />} />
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
      <Route path="*" element={<Navigate to="/applications" replace />} />
    </Routes>
  );
}
