import { describe, expect, it, vi } from "vitest";
import { bumpLive, shownCount, syncLive } from "@/components/shell/liveCount";
import { createEventBus, type SourceLike } from "@/lib/eventBus";

describe("live badge", () => {
  it("adds events on top of the server count and drops them on a new render", () => {
    let l = syncLive({ token: 1, extra: 0 }, 1);
    l = bumpLive(bumpLive(l));
    expect(shownCount(0, l)).toBe(2);
    l = syncLive(l, 2);
    expect(shownCount(0, l)).toBe(0);
    expect(shownCount(3, l)).toBe(3);
  });

  it("keeps the overlay while the token is unchanged", () => {
    const l = bumpLive({ token: 1, extra: 0 });
    expect(syncLive(l, 1)).toBe(l);
  });
});

describe("event bus", () => {
  function setup() {
    const listeners = new Map<string, (ev: MessageEvent<string>) => void>();
    let opened = 0;
    let closed = 0;
    const open = (): SourceLike => {
      opened++;
      return { addEventListener: (t, cb) => listeners.set(t, cb), close: () => void closed++ };
    };
    const bus = createEventBus(open, ["message", "self"], ["self"]);
    const raw = (t: string, data: string) => listeners.get(t)!({ data } as MessageEvent<string>);
    const emit = (t: string, p: unknown) => raw(t, JSON.stringify(p));
    return { bus, emit, raw, counts: () => ({ opened, closed }) };
  }

  it("shares one source, closes with the last subscriber", () => {
    const { bus, counts } = setup();
    const u1 = bus.subscribe({ current: {} }, () => {});
    const u2 = bus.subscribe({ current: {} }, () => {});
    expect(counts()).toEqual({ opened: 1, closed: 0 });
    u1();
    expect(counts().closed).toBe(0);
    u2();
    expect(counts().closed).toBe(1);
    bus.subscribe({ current: {} }, () => {});
    expect(counts().opened).toBe(2);
  });

  it("delivers to every subscriber and refreshes once per event", () => {
    const { bus, emit } = setup();
    const got: unknown[] = [];
    let refreshes = 0;
    const refresh = () => void refreshes++;
    bus.subscribe({ current: { message: (p) => got.push(p) } }, refresh);
    bus.subscribe({ current: { message: (p) => got.push(p) } }, refresh);
    emit("message", { id: 1 });
    expect(got).toEqual([{ id: 1 }, { id: 1 }]);
    expect(refreshes).toBe(0);
    emit("self", {});
    expect(refreshes).toBe(1);
  });

  it("a throwing handler or bad payload doesn't block other subscribers or the refresh", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { bus, emit, raw } = setup();
    const got: unknown[] = [];
    let refreshes = 0;
    const refresh = () => void refreshes++;
    bus.subscribe({ current: { self: () => { throw new Error("boom"); } } }, refresh);
    bus.subscribe({ current: { self: (p) => got.push(p) } }, refresh);
    emit("self", { n: 1 });
    expect(got).toEqual([{ n: 1 }]);
    expect(refreshes).toBe(1);
    raw("self", "{not json");
    expect(got).toEqual([{ n: 1 }]);
    expect(refreshes).toBe(2);
    expect(err).toHaveBeenCalledTimes(2);
    err.mockRestore();
  });
});
