export type Live = { token: number; extra: number };

// token changes on every server render of the shell, so a refresh always drops the overlay
export const syncLive = (l: Live, token: number): Live => (l.token === token ? l : { token, extra: 0 });
export const bumpLive = (l: Live): Live => ({ ...l, extra: l.extra + 1 });
export const shownCount = (unread: number, l: Live) => unread + l.extra;
