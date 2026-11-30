import { Menu as MenuIcon, X } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { useSidebar } from "@/shared/hooks/useSidebar";
import { useServer } from "@/shared/hooks/useServer";
import { navigationFor } from "@/shared/utils/navigation";
import { ServerSwitcher } from "./ServerSwitcher";

export function ServerLayout() {
  const { botId, guildId, overview } = useServer();
  const sidebar = useSidebar();
  const name = overview.data?.name ?? "Server";

  return (
    <div className="min-h-dvh md:flex">
      <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 md:hidden">
        <button type="button" aria-label="Open menu" aria-expanded={sidebar.open} onClick={sidebar.toggle}>{sidebar.open ? <X /> : <MenuIcon />}</button>
        <span className="truncate font-semibold">{name}</span>
      </div>

      <aside className={`${sidebar.open ? "fixed inset-x-0 bottom-0 top-[53px] z-30 flex" : "hidden"} flex-col border-line bg-surface md:sticky md:inset-auto md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:border-r xl:w-64`}>
        <ServerSwitcher />
        <nav aria-label="Server sections" className="flex flex-1 flex-col gap-4 overflow-y-auto p-2.5">
          {navigationFor(overview.data?.access).map((group) => (
            <div key={group.title}>
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/70">{group.title}</p>
              {group.links.map(({ path, label, icon: Icon, tone }) => (
                <NavLink
                  key={path}
                  to={`/bots/${botId}/${guildId}${path && `/${path}`}`}
                  end
                  onClick={sidebar.close}
                  className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13.5px] font-medium transition-colors ${isActive ? "bg-accent text-white" : "text-muted hover:bg-hover hover:text-text"}`}
                >
                  {({ isActive }) => <><Icon aria-hidden size={17} className={`shrink-0 ${isActive ? "" : tone.text}`} /> <span className="truncate">{label}</span></>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-6 xl:px-10 xl:py-8">
        <Outlet />
      </main>
    </div>
  );
}
