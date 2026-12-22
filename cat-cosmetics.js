(() => {
  "use strict";
  // Dr. Cat cosmetics catalog (pilot, local only).
  // Every item is one SVG <g> drawn on the shared 400x400 canvas, so
  // composing a cat = concatenating groups in layer order. No image files.
  // Loaded lazily (see lazy-loader.js "cat" module) on shop intent / idle.

  const BASE_BACK = `
  <g class="cat-base-back">
    <path d="M292 318 q58 6 62 -34 q2 -22 -14 -30 q4 34 -22 44 q-16 6 -26 2 z" fill="#f59e0b" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M150 292 h34 v62 h-34zM216 292 h34 v62 h-34z" fill="#fbbf24" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
    <ellipse cx="200" cy="272" rx="80" ry="58" fill="#fbbf24" stroke="#92400e" stroke-width="5"/>
    <ellipse cx="200" cy="288" rx="42" ry="38" fill="#fef3c7"/>
    <path d="M126 246 q-26 34 -14 66 M274 246 q26 34 14 66" fill="none" stroke="#f59e0b" stroke-width="26" stroke-linecap="round"/>
    <circle cx="112" cy="316" r="17" fill="#fbbf24" stroke="#92400e" stroke-width="5"/>
    <circle cx="288" cy="316" r="17" fill="#fbbf24" stroke="#92400e" stroke-width="5"/>
  </g>`;
  const BASE_HEAD = `
  <g class="cat-base-head">
    <path d="M118 108 L104 44 L166 74 Z" fill="#fbbf24" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M282 108 L296 44 L234 74 Z" fill="#fbbf24" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/>
    <path d="M122 96 L114 60 L148 78 Z" fill="#fda4af"/>
    <path d="M278 96 L286 60 L252 78 Z" fill="#fda4af"/>
    <circle cx="200" cy="148" r="84" fill="#fbbf24" stroke="#92400e" stroke-width="5"/>
    <path d="M168 74 q6 14 2 26 M200 66 q2 14 0 28 M232 74 q-6 14 -2 26" fill="none" stroke="#d97706" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="166" cy="146" rx="11" ry="15" fill="#1f2937"/>
    <ellipse cx="234" cy="146" rx="11" ry="15" fill="#1f2937"/>
    <circle cx="170" cy="140" r="4" fill="#fff"/><circle cx="238" cy="140" r="4" fill="#fff"/>
    <path d="M192 172 q8 -6 16 0 q-2 9 -8 9 q-6 0 -8 -9" fill="#f472b6" stroke="#be185d" stroke-width="3" stroke-linejoin="round"/>
    <path d="M200 181 q0 10 -12 12 M200 181 q0 10 12 12" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
    <g stroke="#92400e" stroke-width="3.5" stroke-linecap="round">
      <path d="M96 164 L140 172 M100 188 L142 184 M304 164 L260 172 M300 188 L258 184"/>
    </g>
    <circle cx="140" cy="182" r="11" fill="#fda4af" opacity=".65"/>
    <circle cx="260" cy="182" r="11" fill="#fda4af" opacity=".65"/>
  </g>`;
  const BASE = BASE_BACK + BASE_HEAD;

  const item = (id, slot, name, rarity, price, level, svg) => ({ id, slot, name, rarity, price, level, svg });

  const CATALOG = [
    // hats
    item("hat-none", "hat", "בלי כובע", "default", 0, 1, ""),
    item("hat-surgical", "hat", "כובע מנתח", "common", 50, 1,
      `<g><path d="M126 104 q6 -52 74 -52 q68 0 74 52 q-74 -18 -148 0z" fill="#7dd3fc" stroke="#0369a1" stroke-width="5" stroke-linejoin="round"/><path d="M126 104 q74 -18 148 0 l0 14 q-74 -18 -148 0z" fill="#38bdf8" stroke="#0369a1" stroke-width="5" stroke-linejoin="round"/><path d="M176 74 c-6-8-20-2-16 8 c3 7 16 12 16 12 s13-5 16-12 c4-10-10-16-16-8zM226 66 c-5-7-17-2-14 7 c2 6 14 10 14 10 s12-4 14-10 c3-9-9-14-14-7z" fill="#fff" opacity=".9"/></g>`),
    item("hat-santa", "hat", "כובע סנטה", "common", 80, 2,
      `<g><path d="M122 108 q10 -66 84 -70 q52 -2 78 34 q10 14 2 24 q-14 16 -38 2 q-60 -30 -126 10z" fill="#dc2626" stroke="#7f1d1d" stroke-width="5" stroke-linejoin="round"/><rect x="118" y="96" width="164" height="26" rx="13" fill="#fff" stroke="#d1d5db" stroke-width="4"/><circle cx="292" cy="104" r="20" fill="#fff" stroke="#d1d5db" stroke-width="4"/></g>`),
    item("hat-crown", "hat", "כתר זהב", "epic", 400, 5,
      `<g><path d="M138 102 L128 44 L172 76 L200 34 L228 76 L272 44 L262 102 Z" fill="#facc15" stroke="#a16207" stroke-width="5" stroke-linejoin="round"/><rect x="136" y="96" width="128" height="18" rx="6" fill="#eab308" stroke="#a16207" stroke-width="4"/><circle cx="168" cy="88" r="8" fill="#ef4444"/><circle cx="200" cy="82" r="9" fill="#3b82f6"/><circle cx="232" cy="88" r="8" fill="#22c55e"/><circle cx="128" cy="40" r="7" fill="#fde047"/><circle cx="200" cy="30" r="8" fill="#fde047"/><circle cx="272" cy="40" r="7" fill="#fde047"/></g>`),
    item("hat-halo", "hat", "הילה מלאכית", "legendary", 1000, 8,
      `<g class="cat-anim-float"><ellipse cx="200" cy="42" rx="58" ry="15" fill="none" stroke="#fde047" stroke-width="10"/><ellipse cx="200" cy="42" rx="58" ry="15" fill="none" stroke="#fef9c3" stroke-width="4"/><path d="M112 66 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4zM292 58 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#fde047"/></g>`),
    // glasses
    item("glasses-none", "glasses", "בלי משקפיים", "default", 0, 1, ""),
    item("glasses-round", "glasses", "משקפיים עגולים", "common", 50, 1,
      `<g fill="rgba(186,230,253,.25)" stroke="#374151" stroke-width="6"><circle cx="166" cy="146" r="30"/><circle cx="234" cy="146" r="30"/><path d="M196 142 q4 -6 8 0 M136 140 L116 132 M264 140 L284 132" fill="none" stroke-linecap="round"/></g>`),
    item("glasses-sun", "glasses", "משקפי שמש", "rare", 150, 3,
      `<g><path d="M128 128 h64 l-6 40 q-2 14 -18 14 h-14 q-16 0 -20 -16zM208 128 h64 l-6 38 q-4 16 -20 16 h-14 q-16 0 -18 -14z" fill="#111827" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M192 134 q8 -6 16 0 M128 132 L112 124 M272 132 L288 124" fill="none" stroke="#111827" stroke-width="7" stroke-linecap="round"/><path d="M142 138 l18 30 M222 138 l18 30" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/></g>`),
    item("glasses-monocle", "glasses", "מונוקל", "epic", 400, 5,
      `<g><circle cx="234" cy="146" r="32" fill="rgba(254,249,195,.3)" stroke="#ca8a04" stroke-width="7"/><path d="M258 170 q22 44 4 88 q-8 20 -26 30" fill="none" stroke="#ca8a04" stroke-width="4" stroke-dasharray="2 7" stroke-linecap="round"/><circle cx="234" cy="112" r="6" fill="#facc15" stroke="#a16207" stroke-width="3"/></g>`),
    // shirts (under the coat, visible through its open front + sleeves)
    item("shirt-tee", "shirt", "חולצת טי", "default", 0, 1,
      `<g><path d="M134 232 q66 -24 132 0 l10 84 q-76 18 -152 0z" fill="#38bdf8" stroke="#0369a1" stroke-width="5" stroke-linejoin="round"/><path d="M172 220 q28 16 56 0 l-6 18 q-22 10 -44 0z" fill="#0284c7"/><path d="M186 262 h28 M200 248 v28" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g>`),
    item("shirt-scrubs", "shirt", "חולצת סקרבס", "common", 80, 2,
      `<g><path d="M134 232 q66 -24 132 0 l10 84 q-76 18 -152 0z" fill="#14b8a6" stroke="#0f766e" stroke-width="5" stroke-linejoin="round"/><path d="M172 218 L200 262 L228 218 L212 212 L200 236 L188 212z" fill="#0d9488" stroke="#0f766e" stroke-width="4" stroke-linejoin="round"/><rect x="146" y="288" width="32" height="24" rx="4" fill="#0d9488" stroke="#0f766e" stroke-width="4"/></g>`),
    item("shirt-sweater", "shirt", "סוודר חג", "rare", 150, 3,
      `<g><path d="M134 232 q66 -24 132 0 l10 84 q-76 18 -152 0z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="5" stroke-linejoin="round"/><path d="M128 278 q72 16 144 0" fill="none" stroke="#fef3c7" stroke-width="8"/><path d="M200 240 l7 14 15 2 -11 10 3 15 -14 -8 -14 8 3 -15 -11 -10 15 -2z" fill="#facc15" stroke="#a16207" stroke-width="3" stroke-linejoin="round"/></g>`),
    item("shirt-hoodie", "shirt", "קפוצ׳ון", "epic", 400, 5,
      `<g><path d="M134 232 q66 -24 132 0 l10 84 q-76 18 -152 0z" fill="#7c3aed" stroke="#4c1d95" stroke-width="5" stroke-linejoin="round"/><path d="M168 216 q32 20 64 0 l-8 26 q-24 12 -48 0z" fill="#6d28d9" stroke="#4c1d95" stroke-width="4" stroke-linejoin="round"/><path d="M188 242 v22 M212 242 v22" stroke="#ede9fe" stroke-width="6" stroke-linecap="round"/><rect x="168" y="288" width="64" height="26" rx="8" fill="#6d28d9" stroke="#4c1d95" stroke-width="4"/></g>`),
    // pants
    item("pants-jeans", "pants", "ג׳ינס", "default", 0, 1,
      `<g><path d="M140 306 h120 l-6 52 h-42 l-12 -34 l-12 34 h-42z" fill="#2563eb" stroke="#1e3a8a" stroke-width="5" stroke-linejoin="round"/><path d="M140 320 h120" stroke="#1d4ed8" stroke-width="6"/><path d="M158 306 v18 M242 306 v18" stroke="#93c5fd" stroke-width="5"/></g>`),
    item("pants-scrubs", "pants", "מכנסי סקרבס", "common", 80, 2,
      `<g><path d="M140 306 h120 l-6 52 h-42 l-12 -34 l-12 34 h-42z" fill="#0d9488" stroke="#115e59" stroke-width="5" stroke-linejoin="round"/><path d="M182 306 q18 12 36 0" fill="none" stroke="#ccfbf1" stroke-width="5"/></g>`),
    item("pants-shorts", "pants", "שורטס", "rare", 150, 3,
      `<g><path d="M140 306 h120 l-4 30 h-44 l-12 -18 l-12 18 h-44z" fill="#f97316" stroke="#9a3412" stroke-width="5" stroke-linejoin="round"/><path d="M144 328 h40 M216 328 h40" stroke="#ffedd5" stroke-width="6"/></g>`),
    item("pants-suit", "pants", "מכנסי חליפה", "epic", 400, 5,
      `<g><path d="M140 306 h120 l-6 52 h-42 l-12 -34 l-12 34 h-42z" fill="#1f2937" stroke="#030712" stroke-width="5" stroke-linejoin="round"/><path d="M167 312 v42 M233 312 v42" stroke="#4b5563" stroke-width="4"/></g>`),
    // shoes
    item("shoes-sneakers", "shoes", "סניקרס", "default", 0, 1,
      `<g><path d="M128 352 q34 -10 58 2 l2 14 h-66zM214 354 q24 -12 58 -2 l6 16 h-66z" fill="#f8fafc" stroke="#64748b" stroke-width="5" stroke-linejoin="round"/><path d="M122 366 h66 M212 366 h66" stroke="#ef4444" stroke-width="7" stroke-linecap="round"/></g>`),
    item("shoes-crocs", "shoes", "קרוקס", "common", 80, 2,
      `<g><path d="M126 350 q36 -12 62 2 l0 16 h-68zM212 352 q26 -14 62 -2 l6 18 h-68z" fill="#22c55e" stroke="#166534" stroke-width="5" stroke-linejoin="round"/><circle cx="146" cy="356" r="4" fill="#14532d"/><circle cx="166" cy="354" r="4" fill="#14532d"/><circle cx="234" cy="354" r="4" fill="#14532d"/><circle cx="254" cy="356" r="4" fill="#14532d"/></g>`),
    item("shoes-boots", "shoes", "מגפיים", "rare", 150, 3,
      `<g><path d="M140 326 h44 v30 l14 12 h-62zM216 326 h44 v42 h-62 l14 -12z" fill="#92400e" stroke="#451a03" stroke-width="5" stroke-linejoin="round"/><path d="M136 366 h64 M212 366 h64" stroke="#451a03" stroke-width="8" stroke-linecap="round"/></g>`),
    item("shoes-gold", "shoes", "נעלי זהב", "legendary", 1000, 8,
      `<g><path d="M128 352 q34 -10 58 2 l2 14 h-66zM214 354 q24 -12 58 -2 l6 16 h-66z" fill="#facc15" stroke="#a16207" stroke-width="5" stroke-linejoin="round"/><path d="M150 338 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4zM252 338 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#fef9c3"/></g>`),
    // coats (open front: shirt shows through the middle)
    item("coat-white", "coat", "חלוק לבן", "default", 0, 1,
      `<g><path d="M132 232 q30 -12 52 -8 l-8 104 q-30 4 -52 -4zM268 232 q-30 -12 -52 -8 l8 104 q30 4 52 -4z" fill="#f8fafc" stroke="#94a3b8" stroke-width="5" stroke-linejoin="round"/><path d="M184 224 L176 252 M216 224 L224 252" stroke="#cbd5e1" stroke-width="6"/><rect x="234" y="292" width="30" height="24" rx="4" fill="#fff" stroke="#94a3b8" stroke-width="4"/><path d="M150 256 h20 M160 246 v20" stroke="#ef4444" stroke-width="7" stroke-linecap="round"/></g>`),
    item("coat-blue", "coat", "חלוק כחול", "common", 80, 2,
      `<g><path d="M132 232 q30 -12 52 -8 l-8 104 q-30 4 -52 -4zM268 232 q-30 -12 -52 -8 l8 104 q30 4 52 -4z" fill="#3b82f6" stroke="#1e40af" stroke-width="5" stroke-linejoin="round"/><rect x="234" y="292" width="30" height="24" rx="4" fill="#2563eb" stroke="#1e40af" stroke-width="4"/></g>`),
    item("coat-black", "coat", "חלוק שחור", "epic", 400, 5,
      `<g><path d="M132 232 q30 -12 52 -8 l-8 104 q-30 4 -52 -4zM268 232 q-30 -12 -52 -8 l8 104 q30 4 52 -4z" fill="#1f2937" stroke="#030712" stroke-width="5" stroke-linejoin="round"/><path d="M150 256 h20 M160 246 v20" stroke="#facc15" stroke-width="7" stroke-linecap="round"/></g>`),
    item("coat-gold", "coat", "חלוק זהב", "legendary", 1000, 8,
      `<g><path d="M132 232 q30 -12 52 -8 l-8 104 q-30 4 -52 -4zM268 232 q-30 -12 -52 -8 l8 104 q30 4 52 -4z" fill="#f59e0b" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/><path d="M146 262 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5zM254 300 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#fef9c3"/></g>`),
    // items
    item("item-none", "item", "בלי אביזר", "default", 0, 1, ""),
    item("item-stethoscope", "item", "סטטוסקופ", "common", 50, 1,
      `<g><path d="M158 224 q-6 62 42 70 q48 -8 42 -70" fill="none" stroke="#334155" stroke-width="9" stroke-linecap="round"/><circle cx="158" cy="220" r="10" fill="#94a3b8" stroke="#334155" stroke-width="4"/><circle cx="242" cy="220" r="10" fill="#94a3b8" stroke="#334155" stroke-width="4"/><path d="M200 294 q0 26 24 30" fill="none" stroke="#334155" stroke-width="8" stroke-linecap="round"/><circle cx="232" cy="326" r="17" fill="#e2e8f0" stroke="#334155" stroke-width="5"/><circle cx="232" cy="326" r="8" fill="#38bdf8"/></g>`),
    item("item-coffee", "item", "כוס קפה", "common", 80, 2,
      `<g><path class="cat-anim-steam" d="M296 238 q-8 -14 0 -26 M318 238 q-8 -14 0 -26" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/><path d="M282 248 h58 l-7 78 q-1 12 -14 12 h-16 q-13 0 -14 -12z" fill="#fff" stroke="#92400e" stroke-width="5" stroke-linejoin="round"/><rect x="278" y="238" width="66" height="16" rx="7" fill="#92400e"/><rect x="286" y="282" width="50" height="26" fill="#d97706"/><path d="M306 288 c-4-6-15-2-12 6 c2 5 12 9 12 9 s10-4 12-9 c3-8-8-12-12-6z" fill="#fff"/></g>`),
    item("item-hammer", "item", "פטיש רפלקסים", "rare", 150, 3,
      `<g transform="rotate(24 310 300)"><rect x="302" y="252" width="16" height="96" rx="8" fill="#b45309" stroke="#78350f" stroke-width="4"/><path d="M268 226 h84 l-10 34 h-64z" fill="#dc2626" stroke="#7f1d1d" stroke-width="5" stroke-linejoin="round"/><path d="M310 260 l0 18" stroke="#7f1d1d" stroke-width="6"/></g>`),
    item("item-syringe", "item", "מזרק ענק", "epic", 400, 5,
      `<g transform="rotate(28 312 292)"><rect x="292" y="216" width="42" height="104" rx="10" fill="rgba(224,242,254,.75)" stroke="#0369a1" stroke-width="5"/><rect x="296" y="262" width="34" height="52" fill="#4ade80"/><path d="M284 216 h58 M313 216 v-26 M292 190 h42" stroke="#0369a1" stroke-width="8" stroke-linecap="round"/><path d="M300 320 h26 l-13 30z" fill="#94a3b8" stroke="#475569" stroke-width="4" stroke-linejoin="round"/><path d="M313 350 v34" stroke="#64748b" stroke-width="5" stroke-linecap="round"/><path d="M300 238 h14 M300 254 h14" stroke="#0369a1" stroke-width="4" stroke-linecap="round"/></g>`),
    // backgrounds
    item("bg-clinic", "bg", "מרפאה", "default", 0, 1,
      `<g><rect width="400" height="400" fill="#e0f2fe"/><rect y="318" width="400" height="82" fill="#bae6fd"/><rect x="26" y="42" width="76" height="96" rx="8" fill="#fff" stroke="#7dd3fc" stroke-width="4"/><path d="M64 58 v28 M50 72 h28" stroke="#ef4444" stroke-width="9" stroke-linecap="round"/><path d="M40 106 h48 M40 120 h34" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/><circle cx="338" cy="76" r="30" fill="#fff" stroke="#7dd3fc" stroke-width="4"/><path d="M338 76 L338 58 M338 76 L352 84" stroke="#334155" stroke-width="5" stroke-linecap="round"/></g>`),
    item("bg-or", "bg", "חדר ניתוח", "rare", 150, 3,
      `<g><rect width="400" height="400" fill="#134e4a"/><rect y="318" width="400" height="82" fill="#0f766e"/><path d="M200 0 v34" stroke="#99f6e4" stroke-width="8"/><ellipse cx="200" cy="58" rx="86" ry="26" fill="#ccfbf1" stroke="#5eead4" stroke-width="5"/><circle cx="164" cy="58" r="13" fill="#fef9c3"/><circle cx="200" cy="64" r="15" fill="#fef9c3"/><circle cx="236" cy="58" r="13" fill="#fef9c3"/><rect x="18" y="120" width="86" height="60" rx="8" fill="#022c22" stroke="#2dd4bf" stroke-width="4"/><path d="M26 152 h18 l8 -18 12 34 8 -16 h24" fill="none" stroke="#4ade80" stroke-width="4" stroke-linejoin="round"/></g>`),
    item("bg-rooftop", "bg", "גג בית חולים", "epic", 400, 5,
      `<g><rect width="400" height="400" fill="#fda4af"/><rect width="400" height="240" fill="#fb923c" opacity=".55"/><circle cx="316" cy="86" r="38" fill="#fde047"/><path d="M0 318 v-70 h54 v-38 h44 v108zM298 318 v-92 h48 v-30 h54 v122z" fill="#7c2d12" opacity=".8"/><path d="M316 248 h22 M327 237 v22" stroke="#fff" stroke-width="7" stroke-linecap="round"/><rect y="318" width="400" height="82" fill="#57534e"/><path d="M0 318 h400" stroke="#d6d3d1" stroke-width="6"/></g>`),
    item("bg-space", "bg", "חלל", "legendary", 1000, 8,
      `<g><rect width="400" height="400" fill="#111827"/><g fill="#fff"><circle cx="42" cy="52" r="3"/><circle cx="110" cy="30" r="2"/><circle cx="330" cy="44" r="3"/><circle cx="368" cy="130" r="2"/><circle cx="36" cy="170" r="2"/><circle cx="282" cy="96" r="2"/><circle cx="70" cy="262" r="2"/><circle cx="356" cy="252" r="3"/></g><circle cx="332" cy="306" r="46" fill="#2563eb"/><path d="M296 288 q26 -18 48 2 q-20 16 -48 -2zM306 330 q30 14 54 -4 q-24 24 -54 4z" fill="#22c55e"/><ellipse cx="332" cy="306" rx="72" ry="18" fill="none" stroke="#facc15" stroke-width="6" transform="rotate(-14 332 306)"/><path d="M64 92 l5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5z" fill="#fde047"/></g>`),
    // fx
    item("fx-none", "fx", "בלי אפקט", "default", 0, 1, ""),
    item("fx-sparkles", "fx", "ניצוצות", "rare", 150, 3,
      `<g class="cat-anim-sparkle" fill="#fde047"><path d="M70 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/><path d="M332 150 l5 13 13 5 -13 5 -5 13 -5 -13 -13 -5 13 -5z"/><path d="M96 268 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/><path d="M316 282 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/></g>`),
    item("fx-hearts", "fx", "לבבות", "epic", 400, 5,
      `<g class="cat-anim-hearts" fill="#f472b6"><path d="M72 150 c-10-14-34-4-28 14 c4 12 28 22 28 22 s24-10 28-22 c6-18-18-28-28-14z"/><path d="M330 118 c-8-11-27-3-22 11 c3 10 22 18 22 18 s19-8 22-18 c5-14-14-22-22-11z"/><path d="M104 286 c-7-10-24-3-20 10 c3 9 20 16 20 16 s17-7 20-16 c4-13-13-20-20-10z"/></g>`),
  ];

  const SLOTS = [
    { id: "hat", label: "כובעים" },
    { id: "glasses", label: "משקפיים" },
    { id: "shirt", label: "חולצות" },
    { id: "pants", label: "מכנסיים" },
    { id: "coat", label: "חלוקים" },
    { id: "shoes", label: "נעליים" },
    { id: "item", label: "אביזרים" },
    { id: "bg", label: "רקע" },
    { id: "fx", label: "אפקט" },
  ];
  // Layer order bottom -> top. Coat under head is approximated by drawing
  // coat after base (it only covers the body), item/fx last.
  const LAYER_ORDER = ["bg", "pants", "shoes", "shirt", "coat", "glasses", "hat", "item", "fx"];

  function byId(id) {
    return CATALOG.find((entry) => entry.id === id) || null;
  }

  function escapeAttr(value) {
    return String(value)
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // options: label (accessible name, may be user text), noBackground (cat only,
  // cropped for the small chat button).
  function renderCatSvg(equipped, options = {}) {
    const eq = equipped || {};
    const parts = [];
    for (const slot of LAYER_ORDER) {
      if (slot === "pants") parts.push(BASE_BACK);
      if (slot === "glasses") parts.push(BASE_HEAD);
      if (slot === "bg" && options.noBackground) continue;
      const entry = byId(eq[slot]);
      if (entry && entry.svg) parts.push(entry.svg);
    }
    const label = escapeAttr(options.label || "דוקטור חתול");
    const viewBox = options.noBackground ? "40 14 368 374" : "0 0 400 400";
    return `<svg class="cat-svg" viewBox="${viewBox}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
  }

  // Is anything worn that differs from the default look? (Background excluded:
  // the chat button shows the cat without one.)
  function isDressed(equipped) {
    const eq = equipped || {};
    return Object.entries(eq).some(([slot, id]) => {
      if (slot === "bg") return false;
      const entry = byId(id);
      return Boolean(entry && entry.price > 0);
    });
  }

  const api = { CATALOG, SLOTS, LAYER_ORDER, BASE, BASE_BACK, BASE_HEAD, byId, renderCatSvg, isDressed };
  if (typeof window !== "undefined") window.CatCosmetics = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
