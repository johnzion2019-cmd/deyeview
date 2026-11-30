import { Mark } from "@/components/Mark";
import { Button } from "@/components/ui/button";
import { HOUSE_DAY_SRC } from "@/config/chrome";

export function WelcomeScreen({ onConnect, onDemo }: { onConnect: () => void; onDemo: () => void }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[46%]">
        <img src={HOUSE_DAY_SRC} alt="" className="h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-ink" />
      </div>
      <div className="relative flex flex-1 flex-col justify-end px-6 pb-[max(1.5rem,var(--sab))] pt-[var(--sat)]">
        <Mark />
        <p className="mt-5 text-xs font-medium uppercase tracking-[0.22em] text-primary">DeyeView</p>
        <h1 className="mt-2 text-[2.4rem] font-semibold leading-[1.05] text-mist">Your inverter, from the sunny side of the house.</h1>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted">
          A private companion for Deye hybrid owners. Live power, savings, battery runtime, and tomorrow’s forecast — read on this phone, never parked on a DeyeView server.
        </p>
        <div className="mt-8 space-y-3">
          <Button className="w-full" size="lg" onClick={onConnect}>
            Connect My Deye Inverter
          </Button>
          <Button className="w-full" size="lg" variant="secondary" onClick={onDemo}>
            Try Live Demo
          </Button>
        </div>
        <p className="mt-4 text-center text-xs text-muted">Free · A banner ad on the phone dashboard · No DeyeView account</p>
      </div>
    </div>
  );
}
