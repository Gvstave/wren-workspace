import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/context';

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: 'space_dashboard', end: true },
  { to: '/dashboard/knowledge', label: 'Knowledge', icon: 'school' },
  { to: '/dashboard/appearance', label: 'Appearance', icon: 'palette' },
  { to: '/dashboard/conversations', label: 'Conversations', icon: 'forum' },
  { to: '/dashboard/settings', label: 'Settings', icon: 'settings' },
];

export default function DashboardLayout() {
  const [open, setOpen] = useState(false);       // mobile sidebar
  const [menu, setMenu] = useState(false);       // user menu
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111] font-[Geist,sans-serif]">
      {/* Mobile overlay */}
      {open && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#F3F2EF] border-r border-[#E7E7E4] flex flex-col p-5 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Link to="/" className="text-[20px] font-bold tracking-tighter text-zinc-900 h-[40px] flex items-center px-3 mb-6">
          Wren
        </Link>

        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive ? 'bg-white text-black shadow-sm' : 'text-[#6B6B6B] hover:text-black hover:bg-white/50'
                }`
              }
            >
              <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl border border-[#E7E7E4] bg-[#FCFCFB] p-4">
          <p className="text-sm font-semibold mb-1">Need help?</p>
          <p className="text-xs text-[#6B6B6B] mb-3">Read the docs to set up your bot in minutes.</p>
          <a href="#" className="text-xs font-medium underline underline-offset-2">Open docs</a>
        </div>
      </aside>

      {/* Main column */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 h-[72px] flex items-center justify-between px-6 lg:px-10 border-b border-zinc-200/60 bg-[#F7F7F5]/80 backdrop-blur-md">
          <button
            className="lg:hidden material-symbols-outlined text-2xl"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            menu
          </button>
          <div className="hidden lg:flex items-center gap-2 text-sm text-[#6B6B6B]">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Bot is live
          </div>

          <div className="relative">
            <button
              onClick={() => setMenu((m) => !m)}
              className="flex items-center gap-3 rounded-full border border-[#E7E7E4] bg-[#FCFCFB] pl-1 pr-4 py-1 hover:shadow-sm transition-shadow"
            >
              <span className="w-8 h-8 rounded-full bg-black text-white text-sm font-semibold flex items-center justify-center">
                {user.name[0]}
              </span>
              <span className="hidden sm:block text-sm font-medium">{user.name}</span>
              <span className="material-symbols-outlined text-base text-[#6B6B6B]">expand_more</span>
            </button>

            {menu && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E7E7E4] bg-white shadow-lg p-2">
                <p className="px-3 py-2 text-xs text-[#6B6B6B] truncate">{user.email}</p>
                <button onClick={handleLogout} className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-[#F3F2EF]">
                  Log out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="px-6 lg:px-10 py-10 max-w-[1100px]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
