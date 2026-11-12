import { describe, expect, it } from "vitest";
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
    const emit = (t: string, p: unknown) => listeners.get(t)!({ data: JSON.stringify(p) } as MessageEvent<string>);
    return { bus, emit, counts: () => ({ opened, closed }) };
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
});
