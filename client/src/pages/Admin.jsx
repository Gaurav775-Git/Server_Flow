import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Boxes,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import logo from "../assets/logo.png";
import {
  getAdminOverview,
  loginAdmin,
  logoutAdmin,
  setMaintenanceMode,
} from "../utils/adminApi";
import { getMaintenanceStatus } from "../utils/maintenanceApi";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "projects", label: "Projects", icon: FolderKanban },
];

const Admin = () => {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [data, setData] = useState({ users: [], projects: [] });
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState("overview");
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceUpdating, setMaintenanceUpdating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      const response = await getAdminOverview();
      setData(response.data);
      setAuthenticated(true);
      setError("");
    } catch (err) {
      if (err.status !== 401) setError(err.message);
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMaintenanceStatus()
      .then((response) => {
        if (active) setMaintenanceEnabled(response.enabled);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    getAdminOverview()
      .then((response) => {
        if (!active) return;
        setData(response.data);
        setAuthenticated(true);
      })
      .catch((err) => {
        if (active && err.status !== 401) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data.users;
    return data.users.filter((user) =>
      [user.name, user.email, user.role].some((value) =>
        value?.toLowerCase().includes(term)
      )
    );
  }, [data.users, search]);

  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data.projects;
    return data.projects.filter((project) =>
      [project.name, project.description, project.status, project.user_name, project.user_email]
        .some((value) => value?.toLowerCase().includes(term))
    );
  }, [data.projects, search]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setWorking(true);
    setError("");
    try {
      await loginAdmin(password);
      setPassword("");
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleLogout = async () => {
    setWorking(true);
    try {
      await logoutAdmin();
      setAuthenticated(false);
      setData({ users: [], projects: [] });
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleMaintenanceToggle = async () => {
    setMaintenanceUpdating(true);
    setError("");
    try {
      const response = await setMaintenanceMode(!maintenanceEnabled);
      setMaintenanceEnabled(response.enabled);
    } catch (err) {
      setError(err.message);
    } finally {
      setMaintenanceUpdating(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07090d] text-[#e1e2eb]">
      <header className="border-b border-[#26313a] bg-black/70">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src={logo} alt="ServerFlow" className="h-9 w-9 rounded-lg object-cover" />
            <span className="text-lg font-semibold tracking-tight">ServerFlow</span>
            <span className="rounded-full border border-[#4cd6fb]/30 bg-[#4cd6fb]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4cd6fb]">
              Admin
            </span>
          </Link>
          {authenticated && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-3 rounded-lg border border-[#30363d] bg-[#10151c] px-3 py-2">
                <span className="text-sm text-[#bcc9ce]">Maintenance</span>
                <span className={`text-xs font-semibold ${maintenanceEnabled ? "text-amber-300" : "text-emerald-300"}`}>
                  {maintenanceEnabled ? "ON" : "OFF"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={maintenanceEnabled}
                  aria-label={`Turn maintenance mode ${maintenanceEnabled ? "off" : "on"}`}
                  onClick={handleMaintenanceToggle}
                  disabled={maintenanceUpdating}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4cd6fb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#10151c] disabled:cursor-wait disabled:opacity-60 ${
                    maintenanceEnabled ? "bg-amber-400" : "bg-[#38434c]"
                  }`}
                >
                  <span
                    className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      maintenanceEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={working}
                className="flex items-center gap-2 rounded-lg border border-[#30363d] px-3 py-2 text-sm text-[#bcc9ce] transition hover:border-[#4cd6fb]/50 hover:text-white disabled:opacity-50"
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-[1440px] px-5 py-8 md:px-8">
        {loading ? (
          <div className="py-24 text-center text-sm text-[#88939c]">Checking admin session…</div>
        ) : !authenticated ? (
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#26313a] bg-[#10151c] p-8 shadow-2xl shadow-black/30">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4cd6fb]/10 text-[#4cd6fb]">
              <ShieldCheck size={24} />
            </div>
            <h1 className="text-2xl font-semibold">Admin access</h1>
            <p className="mt-2 text-sm leading-6 text-[#88939c]">
              Enter the admin password configured for the ServerFlow server.
            </p>
            <form onSubmit={handleLogin} className="mt-7 space-y-4">
              <label className="block text-sm font-medium text-[#c5cbd1]" htmlFor="admin-password">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-[#30363d] bg-[#080b10] px-4 py-3 text-white outline-none transition focus:border-[#4cd6fb]"
                placeholder="Admin password"
              />
              {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
              <button
                type="submit"
                disabled={working}
                className="w-full rounded-lg bg-[#4cd6fb] px-4 py-3 font-semibold text-[#003642] transition hover:brightness-110 disabled:opacity-60"
              >
                {working ? "Verifying…" : "Continue"}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col gap-6 md:flex-row">
            <aside className="h-fit w-full shrink-0 rounded-xl border border-[#26313a] bg-[#10151c] p-3 md:sticky md:top-6 md:w-60">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#75818a]">
                Control panel
              </p>
              <nav className="flex gap-2 overflow-x-auto md:flex-col">
                {sections.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveSection(id);
                      setSearch("");
                    }}
                    aria-current={activeSection === id ? "page" : undefined}
                    className={`flex min-w-fit items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4cd6fb] ${
                      activeSection === id
                        ? "border-[#4cd6fb] bg-[#4cd6fb]/10 font-medium text-[#4cd6fb]"
                        : "border-transparent text-[#9ba6af] hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <Icon size={17} />
                    <span className="flex-1">{label}</span>
                    {id === "users" && <span className="text-xs text-[#75818a]">{data.users.length}</span>}
                    {id === "projects" && <span className="text-xs text-[#75818a]">{data.projects.length}</span>}
                  </button>
                ))}
              </nav>
              <div className="mt-4 hidden rounded-lg border border-[#26313a] px-3 py-3 md:block">
                <p className="text-xs text-[#75818a]">Site status</p>
                <p className={`mt-1 flex items-center gap-2 text-sm font-medium ${maintenanceEnabled ? "text-amber-300" : "text-emerald-300"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${maintenanceEnabled ? "bg-amber-300" : "bg-emerald-300"}`} />
                  {maintenanceEnabled ? "Maintenance mode" : "Operational"}
                </p>
              </div>
            </aside>

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#4cd6fb]">Control room</p>
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    {activeSection === "overview" ? "Platform overview" : activeSection === "users" ? "Users" : "Projects"}
                  </h1>
                  <p className="mt-2 text-sm text-[#88939c]">
                    {activeSection === "overview"
                      ? "Monitor registered accounts and projects across ServerFlow."
                      : activeSection === "users"
                        ? `${filteredUsers.length} matching accounts`
                        : `${filteredProjects.length} matching projects`}
                  </p>
                </div>
                {activeSection !== "overview" && (
                  <label className="flex w-full items-center gap-2 rounded-lg border border-[#30363d] bg-[#10151c] px-3 py-2.5 md:max-w-sm">
                    <Search size={17} className="shrink-0 text-[#75818a]" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={activeSection === "users" ? "Search users" : "Search projects"}
                      className="w-full bg-transparent text-sm outline-none placeholder:text-[#66717a]"
                      aria-label={activeSection === "users" ? "Search users" : "Search projects"}
                    />
                  </label>
                )}
              </div>

              {error && <p role="alert" className="mt-6 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>}

              {activeSection === "overview" && (
                <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[
                    { label: "Registered users", value: data.users.length, icon: Users, tone: "text-[#4cd6fb] bg-[#4cd6fb]/10" },
                    { label: "Total projects", value: data.projects.length, icon: FolderKanban, tone: "text-violet-300 bg-violet-400/10" },
                    { label: "Active projects", value: data.projects.filter((project) => project.status === "active").length, icon: Boxes, tone: "text-emerald-300 bg-emerald-400/10" },
                  ].map(({ label, value, icon: Icon, tone }) => (
                    <article key={label} className="rounded-xl border border-[#26313a] bg-[#10151c] p-5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-[#88939c]">{label}</span>
                        <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}><Icon size={19} /></span>
                      </div>
                      <p className="mt-4 text-3xl font-semibold">{value}</p>
                    </article>
                  ))}
                </div>
              )}

              {activeSection === "users" && (
                <div className="mt-8 overflow-x-auto rounded-xl border border-[#26313a]">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="bg-[#10151c] text-xs uppercase tracking-wider text-[#75818a]">
                      <tr><th className="px-5 py-3">Account</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Projects</th><th className="px-5 py-3">Joined</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#202a32] bg-[#0c1015]">
                      {filteredUsers.map((user) => (
                        <tr key={user.id} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-4"><p className="font-medium text-white">{user.name}</p><p className="mt-1 text-xs text-[#75818a]">{user.email}</p></td>
                          <td className="px-5 py-4"><span className="rounded-full border border-[#30363d] px-2.5 py-1 text-xs text-[#b8c2ca]">{user.role || "user"}</span></td>
                          <td className="px-5 py-4 text-[#bcc9ce]">{user.project_count}</td>
                          <td className="px-5 py-4 text-[#88939c]">{formatDate(user.created_at)}</td>
                        </tr>
                      ))}
                      {!filteredUsers.length && <tr><td colSpan="4" className="px-5 py-10 text-center text-[#75818a]">No matching users.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {activeSection === "projects" && (
                <div className="mt-8 overflow-x-auto rounded-xl border border-[#26313a]">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="bg-[#10151c] text-xs uppercase tracking-wider text-[#75818a]">
                      <tr><th className="px-5 py-3">Project</th><th className="px-5 py-3">Owner</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">Updated</th><th className="px-5 py-3">Build</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#202a32] bg-[#0c1015]">
                      {filteredProjects.map((project) => (
                        <tr key={project.id} className="hover:bg-white/[0.02]">
                          <td className="max-w-[260px] px-5 py-4"><p className="truncate font-medium text-white">{project.name}</p>{project.description && <p className="mt-1 truncate text-xs text-[#75818a]">{project.description}</p>}</td>
                          <td className="px-5 py-4"><p className="text-[#d5dbe0]">{project.user_name || "Deleted user"}</p><p className="mt-1 text-xs text-[#75818a]">{project.user_email || "—"}</p></td>
                          <td className="px-5 py-4"><span className="rounded-full border border-[#30363d] px-2.5 py-1 text-xs text-[#b8c2ca]">{project.status || "unknown"}</span></td>
                          <td className="px-5 py-4 text-xs text-[#88939c]">{formatDate(project.created_at)}</td>
                          <td className="px-5 py-4 text-xs text-[#88939c]">{formatDate(project.updated_at)}</td>
                          <td className="px-5 py-4">{project.cloudinary_url ? <a href={project.cloudinary_url} target="_blank" rel="noreferrer" className="text-[#4cd6fb] hover:underline">ZIP</a> : <span className="text-[#66717a]">—</span>}</td>
                        </tr>
                      ))}
                      {!filteredProjects.length && <tr><td colSpan="6" className="px-5 py-10 text-center text-[#75818a]">No matching projects.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
};

export default Admin;
