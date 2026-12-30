// The palette itself lives in App.css under [data-color].
const COLORS = ['blue', 'green', 'burgundy', 'violet', 'teal', 'rust', 'olive', 'cerise'];

// Same text, same colour, on every device. Room names are case-sensitive, so a
// mistyped name usually gives itself away by turning the tag the wrong colour.
export default function colorFor(text) {
  if (!text) return COLORS[0];

  let hash = 2166136261;
  for (const char of text) {
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  }
  // Fold the high bits down. Without this "Hostel" and "hostel" always match.
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = (hash ^ (hash >>> 13)) >>> 0;

  return COLORS[hash % COLORS.length];
}
