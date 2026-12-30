import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Database,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./Admin.css";
import logo from "../assets/logo.png";
import {
  getAdminActivity,
  getAdminHealth,
  getAdminOverview,
  getApiHealth,
  loginAdmin,
  logoutAdmin,
  setAdminProjectArchived,
  setAdminUserActive,
  setMaintenanceMode,
} from "../utils/adminApi";
import { getMaintenanceStatus } from "../utils/maintenanceApi";

const PAGE_SIZE = 10;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

const formatDuration = (seconds = 0) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
};

const getStatusTone = (status) => {
  if (["online", "ready", "active"].includes(status)) return "text-[#65d8a6]";
  if (["offline", "suspended"].includes(status)) return "text-[#ff8585]";
  if (["incomplete", "check_failed", "draft"].includes(status)) return "text-[#f3c36c]";
  if (status === "archived") return "text-[#b8a1ff]";
  return "text-[#aab4c0]";
};

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "system", label: "System health", icon: Server },
];

const Admin = () => {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [data, setData] = useState({ users: [], projects: [] });
  const [activity, setActivity] = useState([]);
  const [activityError, setActivityError] = useState("");
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState("");
  const [healthCheckedAt, setHealthCheckedAt] = useState(null);
  const [healthRefreshing, setHealthRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState("overview");
  const [userFilter, setUserFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [userSort, setUserSort] = useState("newest");
  const [projectSort, setProjectSort] = useState("updated");
  const [page, setPage] = useState(1);
  const [expandedUser, setExpandedUser] = useState(null);
  const [expandedProject, setExpandedProject] = useState(null);
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [confirmationBusy, setConfirmationBusy] = useState(false);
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

  const loadActivity = useCallback(async () => {
    try {
      const response = await getAdminActivity();
      setActivity(response.data);
      setActivityError("");
    } catch (err) {
      setActivityError(err.message);
    }
  }, []);

  const loadHealth = useCallback(async () => {
    setHealthRefreshing(true);
    const [apiCheck, databaseCheck] = await Promise.allSettled([
      getApiHealth(),
      getAdminHealth(),
    ]);

    const apiStatus =
      apiCheck.status === "fulfilled" && apiCheck.value.data.api === "online"
        ? "online"
        : "offline";
    let databaseData;
    let errors = [];

    if (databaseCheck.status === "fulfilled") {
      databaseData = databaseCheck.value.data;
    } else {
      const failure = databaseCheck.reason;
      databaseData = failure.data?.data || { database: failure.status === 401 ? "unknown" : "offline" };
      errors.push(
        failure.status === 401
          ? "Admin session expired. Sign in again to check database health."
          : failure.message
      );
    }

    if (apiCheck.status === "rejected") {
      errors.push(`API liveness check failed: ${apiCheck.reason.message}`);
    } else if (apiStatus === "offline") {
      errors.push("API liveness endpoint returned an unexpected status.");
    }

    setHealth({ ...databaseData, api: apiStatus });
    setHealthError(errors.join(" "));
    setHealthCheckedAt(new Date().toISOString());
    setHealthRefreshing(false);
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

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    const initialCheck = window.setTimeout(() => {
      if (!active) return;
      loadActivity();
      loadHealth();
    }, 0);
    const intervalId = window.setInterval(() => {
      loadHealth();
      loadActivity();
    }, 30000);
    return () => {
      active = false;
      window.clearTimeout(initialCheck);
      window.clearInterval(intervalId);
    };
  }, [authenticated, loadActivity, loadHealth]);

  useEffect(() => {
    if (!confirmation) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !confirmationBusy) setConfirmation(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmation, confirmationBusy]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return data.users
      .filter((user) => {
        const matchesSearch = [user.name, user.email, user.role].some((value) =>
          value?.toLowerCase().includes(term)
        );
        const isActive = user.is_active !== false;
        return (
          matchesSearch &&
          (userFilter === "all" ||
            (userFilter === "active" && isActive) ||
            (userFilter === "suspended" && !isActive))
        );
      })
      .sort((a, b) => {
        if (userSort === "name") return a.name.localeCompare(b.name);
        if (userSort === "projects") return b.project_count - a.project_count;
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [data.users, search, userFilter, userSort]);

  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return data.projects
      .filter((project) => {
        const matchesSearch = [
          project.name,
          project.description,
          project.status,
          project.user_name,
          project.user_email,
        ].some((value) => value?.toLowerCase().includes(term));
        return matchesSearch && (projectFilter === "all" || project.status === projectFilter);
      })
      .sort((a, b) => {
        if (projectSort === "name") return a.name.localeCompare(b.name);
        if (projectSort === "created") return new Date(b.created_at) - new Date(a.created_at);
        return new Date(b.updated_at) - new Date(a.updated_at);
      });
  }, [data.projects, search, projectFilter, projectSort]);

  const usersPageCount = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const projectsPageCount = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE));
  const visibleUsers = filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const visibleProjects = filteredProjects.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
      setActivity([]);
      setHealth(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmation) return;
    setConfirmationBusy(true);
    setError("");
    try {
      if (confirmation.type === "maintenance") {
        const response = await setMaintenanceMode(confirmation.enabled);
        setMaintenanceEnabled(response.enabled);
      } else if (confirmation.type === "user") {
        await setAdminUserActive(confirmation.id, confirmation.active);
        setPage(1);
        await loadOverview();
        await loadActivity();
      } else if (confirmation.type === "project") {
        await setAdminProjectArchived(confirmation.id, confirmation.archived);
        setPage(1);
        await loadOverview();
        await loadActivity();
      }
      setConfirmation(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmationBusy(false);
    }
  };

  const changeSection = (section) => {
    setActiveSection(section);
    setSearch("");
    setPage(1);
    setExpandedUser(null);
    setExpandedProject(null);
  };

  const setSearchTerm = (value) => {
    setSearch(value);
    setPage(1);
    setExpandedUser(null);
    setExpandedProject(null);
  };

  const maintenanceLabel = confirmation?.type === "maintenance"
    ? confirmation.enabled
      ? "Enable maintenance mode?"
      : "Disable maintenance mode?"
    : confirmation?.type === "user"
      ? confirmation.active
        ? "Restore this account?"
        : "Suspend this account?"
      : confirmation?.type === "project"
        ? confirmation.archived
          ? "Archive this project?"
          : "Restore this project?"
        : "";

  const confirmationDescription = confirmation?.type === "maintenance"
    ? confirmation.enabled
      ? "Visitors will see the maintenance page on every app route except Home and Admin. You can turn it off here at any time."
      : "Normal app routes will become available to visitors again."
    : confirmation?.type === "user"
      ? confirmation.active
        ? `${confirmation.name} will be able to sign in and use their account again.`
        : `${confirmation.name} will be signed out of protected routes and will not be able to sign in until restored. Their projects will remain intact.`
      : confirmation?.type === "project"
        ? confirmation.archived
          ? `${confirmation.name} will be marked archived. You can restore it later from the Archived filter.`
          : `${confirmation.name} will be restored to Active.`
        : "";

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src={logo} alt="ServerFlow" className="h-9 w-9 rounded-lg object-cover" />
            <span className="text-lg font-semibold tracking-tight">ServerFlow</span>
            <span className="rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#cbd0d5]">
              Admin
            </span>
          </Link>
          {authenticated && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="admin-maintenance-control flex items-center gap-3 rounded-lg border px-3 py-2">
                <span className="text-sm text-[#bcc9ce]">Maintenance</span>
                <span className={`text-xs font-semibold ${maintenanceEnabled ? "text-[#f3c36c]" : "text-[#d3d7db]"}`}>
                  {maintenanceEnabled ? "ON" : "OFF"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={maintenanceEnabled}
                  aria-label={`Turn maintenance mode ${maintenanceEnabled ? "off" : "on"}`}
                  onClick={() =>
                    setConfirmation({ type: "maintenance", enabled: !maintenanceEnabled })
                  }
                  disabled={confirmationBusy}
                  className={`relative h-6 w-11 shrink-0 rounded-full border border-white/25 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10151c] disabled:cursor-wait disabled:opacity-60 ${
                    maintenanceEnabled ? "bg-[#f3c36c]" : "bg-[#34383d]"
                  }`}
                >
                  <span
                    className={`absolute left-1 top-1 h-4 w-4 rounded-full transition-transform duration-200 ${
                      maintenanceEnabled ? "bg-[#111316]" : "bg-[#d7dadd]"
                    } ${
                      maintenanceEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={working}
                className="admin-interactive flex items-center gap-2 rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm text-[#bcc9ce] hover:border-white/30 hover:bg-white/[0.035] hover:text-white disabled:opacity-50"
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
          <div className="admin-login-card mx-auto mt-12 max-w-md rounded-2xl border p-8 sm:p-9">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 text-[#d3d7db]">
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
                className="admin-interactive w-full rounded-lg border border-white/15 bg-transparent px-4 py-3 text-white outline-none placeholder:text-white/30 focus:border-white/60 focus:ring-4 focus:ring-white/[0.06]"
                placeholder="Admin password"
              />
              {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
              <button
                type="submit"
                disabled={working}
                className="admin-interactive w-full rounded-lg border border-[#65d8c6]/30 bg-[#65d8c6]/[0.09] px-4 py-3 font-semibold text-[#cafff5] hover:-translate-y-0.5 hover:bg-[#65d8c6]/[0.16] disabled:translate-y-0 disabled:opacity-60"
              >
                {working ? "Verifying…" : "Continue"}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col gap-6 md:flex-row">
            <aside className="admin-glass-panel h-fit w-full shrink-0 rounded-xl p-3 md:sticky md:top-24 md:w-60">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#75818a]">
                Control panel
              </p>
              <nav className="flex gap-2 overflow-x-auto md:flex-col">
                {sections.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => changeSection(id)}
                    aria-current={activeSection === id ? "page" : undefined}
                    className={`admin-interactive flex min-w-fit items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60 ${
                      activeSection === id
                        ? "bg-transparent font-medium text-white"
                        : "text-[#9ba6af] hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        activeSection === id ? "bg-white" : "bg-transparent"
                      }`}
                    />
                    <Icon size={17} />
                    <span className="flex-1">{label}</span>
                    {id === "users" && <span className="text-xs text-[#75818a]">{data.users.length}</span>}
                    {id === "projects" && <span className="text-xs text-[#75818a]">{data.projects.length}</span>}
                  </button>
                ))}
              </nav>
              <div className="mt-4 hidden rounded-lg border border-white/15 px-3 py-3 md:block">
                <p className="text-xs text-[#75818a]">Site status</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-[#d3d7db]">
                  <span className={`h-1.5 w-1.5 rounded-full ${maintenanceEnabled ? "bg-[#f3c36c]" : "bg-[#65d8a6]"}`} />
                  {maintenanceEnabled ? "Maintenance mode" : "Operational"}
                </p>
              </div>
            </aside>

            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="admin-eyebrow mb-2 text-xs font-semibold uppercase tracking-[0.2em]">Control room</p>
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    {sections.find((section) => section.id === activeSection)?.label || "Overview"}
                  </h1>
                  <p className="mt-2 text-sm text-[#88939c]">
                    {activeSection === "overview"
                      ? "Monitor registered accounts and projects across ServerFlow."
                      : activeSection === "users"
                        ? `${filteredUsers.length} matching accounts`
                        : activeSection === "projects"
                          ? `${filteredProjects.length} matching projects`
                          : activeSection === "activity"
                            ? "Recent account, project, and maintenance changes."
                            : "Live API and database availability."}
                  </p>
                </div>
                {(activeSection === "users" || activeSection === "projects") && (
                  <div className="flex w-full flex-col gap-2 sm:flex-row md:max-w-[620px]">
                    <label className="admin-search flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 py-2.5">
                      <Search size={17} className="shrink-0 text-[#75818a]" />
                      <input
                        value={search}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        placeholder={activeSection === "users" ? "Search users" : "Search projects"}
                        className="w-full bg-transparent text-sm outline-none placeholder:text-[#84919b]"
                        aria-label={activeSection === "users" ? "Search users" : "Search projects"}
                      />
                    </label>
                    {activeSection === "users" ? (
                      <>
                        <select
                          className="admin-select rounded-lg border px-3 py-2.5 text-sm"
                          aria-label="Filter users by account status"
                          value={userFilter}
                          onChange={(event) => {
                            setUserFilter(event.target.value);
                            setPage(1);
                            setExpandedUser(null);
                          }}
                        >
                          <option value="all">All accounts</option>
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>
                        <select
                          className="admin-select rounded-lg border px-3 py-2.5 text-sm"
                          aria-label="Sort users"
                          value={userSort}
                          onChange={(event) => {
                            setUserSort(event.target.value);
                            setPage(1);
                            setExpandedUser(null);
                          }}
                        >
                          <option value="newest">Newest first</option>
                          <option value="name">Name A–Z</option>
                          <option value="projects">Most projects</option>
                        </select>
                      </>
                    ) : (
                      <>
                        <select
                          className="admin-select rounded-lg border px-3 py-2.5 text-sm"
                          aria-label="Filter projects by status"
                          value={projectFilter}
                          onChange={(event) => {
                            setProjectFilter(event.target.value);
                            setPage(1);
                            setExpandedProject(null);
                          }}
                        >
                          <option value="all">All projects</option>
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                        <select
                          className="admin-select rounded-lg border px-3 py-2.5 text-sm"
                          aria-label="Sort projects"
                          value={projectSort}
                          onChange={(event) => {
                            setProjectSort(event.target.value);
                            setPage(1);
                            setExpandedProject(null);
                          }}
                        >
                          <option value="updated">Recently updated</option>
                          <option value="created">Recently created</option>
                          <option value="name">Name A–Z</option>
                        </select>
                      </>
                    )}
                  </div>
                )}
              </div>

              {error && <p role="alert" className="mt-6 rounded-lg border border-red-500/30 p-3 text-sm text-red-300">{error}</p>}

              {activeSection === "overview" && (
                <>
                  <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {[
                      { label: "Registered users", value: data.users.length, icon: Users, tone: "text-[#7dd3fc]" },
                      { label: "Total projects", value: data.projects.length, icon: FolderKanban, tone: "text-[#b8a1ff]" },
                      { label: "Active projects", value: data.projects.filter((project) => project.status === "active").length, icon: Boxes, tone: "text-[#65d8a6]" },
                    ].map(({ label, value, icon: Icon, tone }) => (
                      <article key={label} className="admin-glass-panel rounded-xl p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-[#88939c]">{label}</span>
                          <span className={`flex h-10 w-10 items-center justify-center ${tone}`}><Icon size={19} /></span>
                        </div>
                        <p className="mt-4 text-3xl font-semibold">{value}</p>
                      </article>
                    ))}
                  </div>
                  <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
                    <section className="admin-glass-panel rounded-xl p-5">
                      <div className="mb-5 flex items-center justify-between gap-4">
                        <div>
                          <h2 className="text-lg font-semibold">Recent activity</h2>
                          <p className="mt-1 text-sm text-[#88939c]">Latest account and project events</p>
                        </div>
                        <button
                          type="button"
                          onClick={loadActivity}
                          className="admin-interactive rounded-md p-2 text-[#aeb4ba] hover:bg-white/[0.05] hover:text-white"
                          aria-label="Refresh activity"
                        >
                          <RefreshCw size={16} />
                        </button>
                      </div>
                      <ActivityList activity={activity.slice(0, 5)} error={activityError} />
                    </section>
                    <section className="admin-glass-panel rounded-xl p-5">
                      <div className="mb-5 flex items-center justify-between">
                        <div>
                          <h2 className="text-lg font-semibold">System health</h2>
                          <p className="mt-1 text-sm text-[#88939c]">Current service status</p>
                        </div>
                        <button
                          type="button"
                          onClick={loadHealth}
                          disabled={healthRefreshing}
                          className="admin-interactive rounded-md p-2 text-[#aeb4ba] hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
                          aria-label="Refresh system health"
                        >
                          <RefreshCw size={16} className={healthRefreshing ? "animate-spin" : ""} />
                        </button>
                      </div>
                      <HealthSummary health={health} error={healthError} checkedAt={healthCheckedAt} />
                    </section>
                  </div>
                </>
              )}

              {activeSection === "users" && (
                <>
                  <div className="admin-table-shell mt-8 overflow-x-auto rounded-xl">
                    <table className="w-full min-w-[850px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wider text-[#9ba8b2]">
                        <tr>
                          <th className="px-5 py-3">Account</th>
                          <th className="px-5 py-3">Role</th>
                          <th className="px-5 py-3">Projects</th>
                          <th className="px-5 py-3">Joined</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07]">
                        {visibleUsers.map((user) => {
                          const isActive = user.is_active !== false;
                          const isExpanded = expandedUser === user.id;
                          return (
                            <UserRows
                              key={user.id}
                              user={user}
                              isActive={isActive}
                              isExpanded={isExpanded}
                              onToggleDetails={() => setExpandedUser(isExpanded ? null : user.id)}
                              onStatus={() =>
                                setConfirmation({
                                  type: "user",
                                  id: user.id,
                                  name: user.name,
                                  active: !isActive,
                                })
                              }
                            />
                          );
                        })}
                        {!visibleUsers.length && <tr><td colSpan="6" className="px-5 py-10 text-center text-[#75818a]">No matching accounts.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={page}
                    pages={usersPageCount}
                    setPage={(nextPage) => {
                      setExpandedUser(null);
                      setPage(nextPage);
                    }}
                    count={filteredUsers.length}
                  />
                </>
              )}

              {activeSection === "projects" && (
                <>
                  <div className="admin-table-shell mt-8 overflow-x-auto rounded-xl">
                    <table className="w-full min-w-[1020px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wider text-[#9ba8b2]">
                        <tr>
                          <th className="px-5 py-3">Project</th>
                          <th className="px-5 py-3">Owner</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3">Created</th>
                          <th className="px-5 py-3">Updated</th>
                          <th className="px-5 py-3">Build</th>
                          <th className="px-5 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07]">
                        {visibleProjects.map((project) => {
                          const archived = project.status === "archived";
                          const isExpanded = expandedProject === project.id;
                          return (
                            <ProjectRows
                              key={project.id}
                              project={project}
                              archived={archived}
                              isExpanded={isExpanded}
                              onToggleDetails={() => setExpandedProject(isExpanded ? null : project.id)}
                              onArchive={() =>
                                setConfirmation({
                                  type: "project",
                                  id: project.id,
                                  name: project.name,
                                  archived: !archived,
                                })
                              }
                            />
                          );
                        })}
                        {!visibleProjects.length && <tr><td colSpan="7" className="px-5 py-10 text-center text-[#75818a]">No matching projects.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={page}
                    pages={projectsPageCount}
                    setPage={(nextPage) => {
                      setExpandedProject(null);
                      setPage(nextPage);
                    }}
                    count={filteredProjects.length}
                  />
                </>
              )}

              {activeSection === "activity" && (
                <section className="admin-glass-panel mt-8 rounded-xl p-5">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold">Activity history</h2>
                      <p className="mt-1 text-sm text-[#88939c]">Recent account, project, and maintenance changes</p>
                    </div>
                    <button
                      type="button"
                      onClick={loadActivity}
                      className="admin-interactive flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-[#c4c9ce] hover:bg-white/[0.04]"
                    >
                      <RefreshCw size={15} /> Refresh
                    </button>
                  </div>
                  <ActivityList activity={activity} error={activityError} />
                </section>
              )}

              {activeSection === "system" && (
                <section className="mt-8">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">Service health</h2>
                      <p className="mt-1 text-sm text-[#88939c]">API and database availability, refreshed every 30 seconds.</p>
                    </div>
                    <button
                      type="button"
                      onClick={loadHealth}
                      disabled={healthRefreshing}
                      className="admin-interactive flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm text-[#c4c9ce] hover:bg-white/[0.04] disabled:opacity-50"
                    >
                      <RefreshCw size={15} className={healthRefreshing ? "animate-spin" : ""} />
                      Refresh now
                    </button>
                  </div>
                  <HealthDetails health={health} error={healthError} checkedAt={healthCheckedAt} />
                </section>
              )}
            </div>
          </div>
        )}
      </section>

      {confirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !confirmationBusy) setConfirmation(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="admin-glass-panel w-full max-w-md rounded-2xl p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 text-[#d3d7db]">
                  <CircleAlert size={18} />
                </span>
                <div>
                  <h2 id="confirm-title" className="text-lg font-semibold">{maintenanceLabel}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#a4adb5]">{confirmationDescription}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                disabled={confirmationBusy}
                className="admin-interactive rounded-md p-1 text-[#8e99a2] hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <X size={18} />
              </button>
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-500/30 p-3 text-sm text-red-300">{error}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                disabled={confirmationBusy}
                className="admin-interactive rounded-lg border border-white/15 px-4 py-2 text-sm text-[#c4c9ce] hover:bg-white/[0.04] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={confirmationBusy}
                className="admin-interactive rounded-lg border border-white/30 bg-white/[0.08] px-4 py-2 text-sm font-medium text-white hover:bg-white/[0.14] disabled:opacity-50"
              >
                {confirmationBusy ? "Saving…" : "Confirm"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};

const UserRows = ({ user, isActive, isExpanded, onToggleDetails, onStatus }) => (
  <>
    <tr>
      <td className="px-5 py-4">
        <p className="font-medium text-white">{user.name}</p>
        <p className="mt-1 text-xs text-[#75818a]">{user.email}</p>
      </td>
      <td className="px-5 py-4 text-[#bcc9ce]">{user.role || "user"}</td>
      <td className="px-5 py-4 text-[#bcc9ce]">{user.project_count}</td>
      <td className="px-5 py-4 text-[#88939c]">{formatDate(user.created_at)}</td>
      <td className="px-5 py-4">
        <span className={`inline-flex items-center gap-2 text-xs ${getStatusTone(isActive ? "active" : "suspended")}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-[#65d8a6]" : "bg-[#ff8585]"}`} />
          {isActive ? "Active" : "Suspended"}
        </span>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button type="button" onClick={onToggleDetails} aria-expanded={isExpanded} className="admin-interactive inline-flex items-center gap-1 text-xs text-[#c4c9ce] hover:text-white">
            {isExpanded ? "Hide" : "Details"} <ChevronDown size={13} className={isExpanded ? "rotate-180" : ""} />
          </button>
          <button type="button" onClick={onStatus} className="admin-interactive text-xs text-[#9ba6af] hover:text-white">
            {isActive ? "Suspend" : "Restore"}
          </button>
        </div>
      </td>
    </tr>
    {isExpanded && (
      <tr>
        <td colSpan="6" className="border-t border-white/[0.06] px-5 py-4">
          <dl className="grid gap-4 text-xs sm:grid-cols-3">
            <div><dt className="text-[#75818a]">Account ID</dt><dd className="mt-1 break-all text-[#c4c9ce]">{user.id}</dd></div>
            <div><dt className="text-[#75818a]">Registered</dt><dd className="mt-1 text-[#c4c9ce]">{formatDate(user.created_at)}</dd></div>
            <div><dt className="text-[#75818a]">Owned projects</dt><dd className="mt-1 text-[#c4c9ce]">{user.project_count}</dd></div>
          </dl>
        </td>
      </tr>
    )}
  </>
);

const ProjectRows = ({ project, archived, isExpanded, onToggleDetails, onArchive }) => (
  <>
    <tr>
      <td className="max-w-[260px] px-5 py-4">
        <p className="truncate font-medium text-white">{project.name}</p>
        {project.description && <p className="mt-1 truncate text-xs text-[#75818a]">{project.description}</p>}
      </td>
      <td className="px-5 py-4">
        <p className="text-[#d5dbe0]">{project.user_name || "Deleted user"}</p>
        <p className="mt-1 text-xs text-[#75818a]">{project.user_email || "—"}</p>
      </td>
      <td className="px-5 py-4">
        <span className={`inline-flex items-center gap-2 text-xs ${getStatusTone(project.status)}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${
            project.status === "active"
              ? "bg-[#65d8a6]"
              : project.status === "draft"
                ? "bg-[#f3c36c]"
                : project.status === "archived"
                  ? "bg-[#b8a1ff]"
                  : "bg-[#aab4c0]"
          }`} />
          {project.status || "unknown"}
        </span>
      </td>
      <td className="px-5 py-4 text-xs text-[#88939c]">{formatDate(project.created_at)}</td>
      <td className="px-5 py-4 text-xs text-[#88939c]">{formatDate(project.updated_at)}</td>
      <td className="px-5 py-4">{project.cloudinary_url ? <a href={project.cloudinary_url} target="_blank" rel="noreferrer" className="text-[#d3d7db] hover:text-white hover:underline">ZIP</a> : <span className="text-[#66717a]">—</span>}</td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button type="button" onClick={onToggleDetails} aria-expanded={isExpanded} className="admin-interactive inline-flex items-center gap-1 text-xs text-[#c4c9ce] hover:text-white">
            {isExpanded ? "Hide" : "Details"} <ChevronDown size={13} className={isExpanded ? "rotate-180" : ""} />
          </button>
          <button type="button" onClick={onArchive} className="admin-interactive text-xs text-[#9ba6af] hover:text-white">
            {archived ? "Restore" : "Archive"}
          </button>
        </div>
      </td>
    </tr>
    {isExpanded && (
      <tr>
        <td colSpan="7" className="border-t border-white/[0.06] px-5 py-4">
          <dl className="grid gap-4 text-xs sm:grid-cols-3">
            <div><dt className="text-[#75818a]">Project ID</dt><dd className="mt-1 break-all text-[#c4c9ce]">{project.id}</dd></div>
            <div><dt className="text-[#75818a]">Description</dt><dd className="mt-1 text-[#c4c9ce]">{project.description || "No description"}</dd></div>
            <div><dt className="text-[#75818a]">Owner</dt><dd className="mt-1 text-[#c4c9ce]">{project.user_email || "Deleted user"}</dd></div>
          </dl>
        </td>
      </tr>
    )}
  </>
);

const Pagination = ({ page, pages, setPage, count }) => {
  if (count <= PAGE_SIZE) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, count);
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-[#88939c]">
      <span>{start}–{end} of {count}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={page === 1}
          className="admin-interactive rounded-md border border-white/15 p-2 hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-35"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="min-w-16 text-center text-xs">Page {page} / {pages}</span>
        <button
          type="button"
          onClick={() => setPage((current) => Math.min(pages, current + 1))}
          disabled={page === pages}
          className="admin-interactive rounded-md border border-white/15 p-2 hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-35"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

const ActivityList = ({ activity, error }) => {
  if (error) return <p role="alert" className="text-sm text-[#c4c9ce]">{error}</p>;
  if (!activity.length) {
    return <p className="py-6 text-center text-sm text-[#75818a]">No recorded activity yet.</p>;
  }
  return (
    <ol className="divide-y divide-white/[0.07]">
      {activity.map((event) => (
        <li key={event.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#65d8c6]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-[#d5dbe0]">{event.summary}</p>
            <p className="mt-1 text-xs text-[#75818a]">{formatDate(event.created_at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
};

const HealthSummary = ({ health, error, checkedAt }) => (
  <div className="space-y-4">
    <HealthLine label="API service" status={health?.api} icon={Server} />
    <HealthLine label="Database connection" status={health?.database} icon={Database} />
    <HealthLine label="Application schema" status={health?.schema_status} icon={Boxes} />
    {health?.schema_status === "incomplete" && (
      <p className="text-xs text-[#c4c9ce]">
        Database is reachable; missing tables: {health.missing_tables.join(", ")}.
      </p>
    )}
    {health?.database_latency_ms != null && (
      <p className="text-xs text-[#75818a]">
        Query {health.database_latency_ms} ms · pool {health.pool?.idle ?? 0}/{health.pool?.total ?? 0} idle
      </p>
    )}
    {error && <p role="alert" className="text-xs text-[#c4c9ce]">{error}</p>}
    {checkedAt && <p className="text-xs text-[#75818a]">Checked {formatDate(checkedAt)}</p>}
  </div>
);

const HealthDetails = ({ health, error, checkedAt }) => (
  <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <HealthCard
        label="API service"
        status={health?.api}
        icon={Server}
        detail={health?.api === "online" ? "Liveness endpoint responded" : "No response from the API"}
      />
      <HealthCard
        label="Database connection"
        status={health?.database}
        icon={Database}
        detail={health?.database_latency_ms != null ? `SELECT 1 completed in ${health.database_latency_ms} ms` : health?.database_error_code || "No query completed"}
      />
      <HealthCard
        label="Application schema"
        status={health?.schema_status === "ready" ? "online" : health?.schema_status === "incomplete" ? "incomplete" : "unknown"}
        icon={Boxes}
        detail={
          health?.missing_tables?.length
            ? `Missing tables: ${health.missing_tables.join(", ")}`
            : health?.stats_error || (health?.schema_status === "ready" ? "Required tables are present" : "Schema not checked")
        }
      />
      <HealthCard
        label="API uptime"
        status={health?.api}
        icon={Activity}
        detail={health?.uptime_seconds != null ? formatDuration(health.uptime_seconds) : "—"}
      />
      <HealthCard
        label="Database pool"
        status={health?.database}
        icon={Database}
        detail={
          health?.pool
            ? `${health.pool.idle} idle · ${health.pool.total} total · ${health.pool.waiting} waiting`
            : "Pool information unavailable"
        }
      />
      <HealthCard
        label="Data records"
        status={health?.user_count != null && health?.project_count != null ? "online" : "unknown"}
        icon={Users}
        detail={
          health?.user_count != null && health?.project_count != null
            ? `${health.user_count} users · ${health.project_count} projects`
            : "Counts unavailable until required tables are present"
        }
      />
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#75818a]">
      <span role={error ? "alert" : undefined}>{error || (checkedAt ? `Last checked ${formatDate(checkedAt)}` : "Waiting for first health check")}</span>
      <span>Refreshes automatically every 30 seconds</span>
    </div>
  </>
);

const statusLabel = (status) => {
  if (status === "online" || status === "ready") return "Available";
  if (status === "offline") return "Unavailable";
  if (status === "incomplete") return "Incomplete";
  if (status === "check_failed") return "Check failed";
  return "Unknown";
};

const HealthLine = ({ label, status, icon: Icon }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="flex items-center gap-2 text-sm text-[#c4c9ce]"><Icon size={15} />{label}</span>
    <span className={`flex items-center gap-1.5 text-xs ${getStatusTone(status)}`}>
      {status === "online" || status === "ready" ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
      {statusLabel(status)}
    </span>
  </div>
);

const HealthCard = ({ label, status, icon: Icon, detail }) => (
  <article className="admin-glass-panel rounded-xl p-5">
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-[#9ba6af]">{label}</p>
      <Icon size={18} className="text-[#c4c9ce]" />
    </div>
    <p className={`mt-4 flex items-center gap-2 text-base font-medium ${getStatusTone(status)}`}>
      {status === "online" || status === "ready" ? <CircleCheck size={16} /> : <CircleAlert size={16} />}
      {statusLabel(status)}
    </p>
    <p className="mt-2 text-xs text-[#75818a]">{detail}</p>
  </article>
);

export default Admin;
