import { useEffect, useRef, useState } from "react";

import eyesClosed from "@/assets/ayra-eyes-closed.webp.asset.json";
import eyesSoft from "@/assets/ayra-eyes-soft.webp.asset.json";
import eyesThink from "@/assets/ayra-eyes-think.webp.asset.json";
import listening from "@/assets/ayra-listening.webp.asset.json";
import mouthAh from "@/assets/ayra-mouth-ah.webp.asset.json";
import mouthOh from "@/assets/ayra-mouth-oh.webp.asset.json";
import mouthSmile from "@/assets/ayra-mouth-smile.webp.asset.json";
import portrait from "@/assets/ayra-portrait.webp.asset.json";
import { useAyra } from "@/lib/boss/voice";
import { cn } from "@/lib/utils";

// Where each expression sits on the portrait, as a share of its width and height.
const EYES = { left: "30.816%", top: "33.691%", width: "38.628%", height: "7.812%" };
const MOUTH = { left: "38.194%", top: "45.166%", width: "23.438%", height: "10.01%" };
const GAZE = { left: "23.003%", top: "29.541%", width: "55.556%", height: "13.672%" };
const SMILE = { left: "28.212%", top: "41.016%", width: "43.403%", height: "18.066%" };

type Mode = "idle" | "listening" | "thinking" | "speaking";

/** How her head sits in each mood: a resting pose, how far it wanders, and how often. */
const POSE: Record<
  Mode,
  { tilt: number; yaw: number; pitch: number; roam: number; every: [number, number]; pace: number }
> = {
  idle: { tilt: 0, yaw: 0, pitch: 0, roam: 1, every: [2600, 6200], pace: 1500 },
  listening: { tilt: 2.1, yaw: 1.5, pitch: 1.2, roam: 0.45, every: [2200, 4200], pace: 1100 },
  thinking: { tilt: -2.2, yaw: -4, pitch: -1.8, roam: 0.35, every: [1800, 3200], pace: 1200 },
  speaking: { tilt: 0, yaw: 0, pitch: 0.6, roam: 0.8, every: [900, 2100], pace: 700 },
};

const between = (a: number, b: number) => a + Math.random() * (b - a);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function AyraFigure({ className }: { className?: string }) {
  const mode = useAyra((s) => s.mode);
  const mouth = useAyra((s) => s.mouth);
  const [lids, setLids] = useState<"open" | "half" | "shut">("open");
  const [smile, setSmile] = useState(false);
  const figure = useRef<HTMLDivElement>(null);
  const was = useRef<Mode>("idle");

  // Blinks close through a half-shut frame, sometimes twice in a row.
  useEffect(() => {
    if (still()) return;
    let t = 0;
    const steps: ["open" | "half" | "shut", number][] = [
      ["half", 45],
      ["shut", 95],
      ["half", 60],
      ["open", 0],
    ];
    const loop = (i: number) => {
      const step = steps[i % steps.length];
      if (!step) return;
      setLids(step[0]);
      const wait = step[1] || (Math.random() < 0.18 ? 190 : between(2200, 5600));
      t = window.setTimeout(() => loop(i + 1), wait);
    };
    t = window.setTimeout(() => loop(0), 1500);
    return () => window.clearTimeout(t);
  }, []);

  // Her head settles into a pose for the mood, then keeps moving a little around it.
  useEffect(() => {
    const el = figure.current;
    if (!el || still()) return;
    const pose = POSE[mode];
    let t = 0;
    const move = () => {
      const r = pose.roam;
      el.style.setProperty("--pace", `${pose.pace}ms`);
      el.style.setProperty("--tilt", `${(pose.tilt + between(-1.5, 1.5) * r).toFixed(2)}deg`);
      el.style.setProperty("--yaw", `${(pose.yaw + between(-3.2, 3.2) * r).toFixed(2)}deg`);
      el.style.setProperty("--pitch", `${(pose.pitch + between(-1.4, 1.8) * r).toFixed(2)}deg`);
      t = window.setTimeout(move, between(pose.every[0], pose.every[1]));
    };
    move();
    return () => window.clearTimeout(t);
  }, [mode]);

  // She smiles after she has answered, when she starts to listen, and now and then on her own.
  useEffect(() => {
    const before = was.current;
    was.current = mode;
    if (still()) return;
    let t = 0;
    const show = (ms: number, then?: () => void) => {
      setSmile(true);
      t = window.setTimeout(() => {
        setSmile(false);
        then?.();
      }, ms);
    };
    const idle = () => {
      t = window.setTimeout(() => show(between(2200, 3600), idle), between(9000, 19000));
    };
    if (mode === "idle") {
      if (before === "speaking") show(2600, idle);
      else idle();
    } else if (mode === "listening") show(1800);
    else setSmile(false);
    return () => window.clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    // Her body leans a few pixels towards the pointer and her head turns to follow it.
    const lean = (e: PointerEvent) => {
      const el = figure.current;
      if (!el || e.pointerType === "touch") return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      el.style.setProperty("--px", `${(x * 9).toFixed(1)}px`);
      el.style.setProperty("--py", `${(y * 5).toFixed(1)}px`);
      el.style.setProperty("--lookx", `${(x * 7).toFixed(2)}deg`);
      el.style.setProperty("--looky", `${(y * -4).toFixed(2)}deg`);
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => window.removeEventListener("pointermove", lean);
  }, []);

  const on = (show: boolean) => (show ? "opacity-100" : "opacity-0");
  const glow = (
    <img
      src={listening.url}
      alt=""
      className={cn(
        "inset-0 size-full transition-opacity duration-500",
        on(mode === "listening"),
      )}
    />
  );

  return (
    <div className={cn("ayra-frame", className)}>
      <div
        ref={figure}
        data-smile={smile}
        className={cn(
          "ayra-figure",
          mode === "listening" && "ayra-listen",
          mode === "thinking" && "ayra-think",
          mode === "speaking" && "ayra-talk",
        )}
      >
        <div className="ayra-sway">
          <div className="ayra-lean">
            <div className="ayra-breath">
              <img
                src={portrait.url}
                alt="AYRA, the AI CEO"
                fetchPriority="high"
                className="inset-0 size-full"
                draggable={false}
              />
              {glow}
              <div className="ayra-head">
                <div className="ayra-neck">
                  <div className="ayra-nod" data-mouth={mouth}>
                    <img src={portrait.url} alt="" className="inset-0 size-full" />
                    {glow}
                    <img
                      src={mouthSmile.url}
                      alt=""
                      style={SMILE}
                      className={cn("ayra-face", on(smile && mouth === "closed"))}
                    />
                    <img
                      src={mouthOh.url}
                      alt=""
                      style={MOUTH}
                      className={cn("transition-opacity duration-75", on(mouth === "oh"))}
                    />
                    <img
                      src={mouthAh.url}
                      alt=""
                      style={MOUTH}
                      className={cn("transition-opacity duration-75", on(mouth === "ah"))}
                    />
                    <img
                      src={eyesThink.url}
                      alt=""
                      style={GAZE}
                      className={cn("ayra-face", on(mode === "thinking"))}
                    />
                    <img
                      src={eyesSoft.url}
                      alt=""
                      style={GAZE}
                      className={cn(
                        lids === "half" ? "opacity-100" : cn("ayra-face", on(smile)),
                      )}
                    />
                    <img
                      src={eyesClosed.url}
                      alt=""
                      style={EYES}
                      className={cn("transition-opacity duration-75", on(lids === "shut"))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
