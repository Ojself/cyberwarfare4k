// hue stays in the green-teal band so avatars sit inside the phosphor palette
export function avatarGlyph(name: string): { initials: string; hue: number } {
  const initials = (name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2) || "??").toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { initials, hue: 90 + (h % 90) };
}
