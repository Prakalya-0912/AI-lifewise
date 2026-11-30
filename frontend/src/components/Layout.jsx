import React, { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { apiFetch } from '../api/client';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshBadges = useCallback(async () => {
    try {
      const [approvals, notifs] = await Promise.all([
        apiFetch('/approvals?status=pending'),
        apiFetch('/notifications?unread_only=true'),
      ]);
      setPendingApprovals(approvals.length);
      setUnreadNotifications(notifs.length);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    refreshBadges();
    const timer = setInterval(refreshBadges, 20000);
    return () => clearInterval(timer);
  }, [refreshBadges]);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pendingApprovals={pendingApprovals}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          onMenuClick={() => setSidebarOpen(true)}
          pendingApprovals={pendingApprovals}
          unreadNotifications={unreadNotifications}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet context={{ refreshBadges }} />
        </main>
      </div>
    </div>
  );
}
