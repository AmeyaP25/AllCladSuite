"use client";

export function Splash({ text = "Connecting to plant database..." }: { text?: string }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-chrome-900">
      <div className="steel-texture w-[460px] overflow-hidden rounded-[4px] border border-black shadow-2xl">
        <div className="h-[3px] bg-ac-red" />
        <div className="flex flex-col items-center px-10 pt-10 pb-7">
          <img src="/brand/logo-white.png" alt="All-Clad" className="h-[72px] w-auto" />
          <div className="mt-6 text-[15px] font-semibold tracking-[0.18em] text-white uppercase">Operations Suite</div>
          <div className="mt-1 text-[11px] tracking-wider text-steel-400">Canonsburg, PA  |  Bonded in the USA since 1971</div>
          <div className="mt-8 h-[3px] w-full overflow-hidden rounded bg-white/10">
            <div className="animate-splash-bar h-full w-1/3 bg-ac-red" />
          </div>
          <div className="mt-2 self-start text-[10.5px] text-steel-500">{text}</div>
        </div>
      </div>
    </div>
  );
}
