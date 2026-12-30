import { useNavigate } from "react-router-dom";
import { Clock3 } from "lucide-react";
import logo from "../assets/logo.png";

const Maintenance = () => {
  const navigate = useNavigate();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07090d] px-5 text-[#e1e2eb]">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#4cd6fb]/[0.07] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[28rem] w-[28rem] rounded-full bg-violet-500/[0.06] blur-3xl" />

      <section className="relative w-full max-w-xl rounded-2xl border border-[#26313a] bg-[#10151c]/90 p-8 text-center shadow-2xl shadow-black/40 sm:p-12">
        <img
          src={logo}
          alt="ServerFlow"
          className="mx-auto h-16 w-16 rounded-2xl object-cover"
        />
        <div className="mx-auto mt-8 flex h-14 w-14 items-center justify-center rounded-full border border-[#4cd6fb]/25 bg-[#4cd6fb]/10 text-[#4cd6fb]">
          <Clock3 size={25} />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.24em] text-[#4cd6fb]">
          We’ll be back soon
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          ServerFlow is under maintenance
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#929da6]">
          We’re making a few improvements behind the scenes. Please check back
          shortly — your projects and data will be waiting for you.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-8 rounded-lg border border-[#30363d] px-5 py-2.5 text-sm font-medium text-[#d3d9de] transition hover:border-[#4cd6fb]/50 hover:text-white"
        >
          Return to home
        </button>
      </section>
    </main>
  );
};

export default Maintenance;
