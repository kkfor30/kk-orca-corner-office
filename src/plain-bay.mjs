// Decorative vector header. All live information is in the adjacent HTML controls.
export const bay = `<svg class="pb-bay" aria-hidden="true" viewBox="0 0 490 152" fill="none">
  <defs>
    <linearGradient id="pb-beam"><stop stop-color="#fff1ae" stop-opacity="0"/><stop offset="1" stop-color="#fff1ae" stop-opacity=".76"/></linearGradient>
    <path id="pb-fir" d="M0 0l-8 19h4l-7 14h9v6h4v-6h9L4 19h4Z"/>
    <path id="pb-surf" d="M0 0h20m6 0h4m56 2h28m5 0h5m14-3h13"/>
  </defs>
  <circle cx="232" cy="51" r="30" fill="var(--sun)" opacity=".22"/>
  <circle cx="232" cy="51" r="23" fill="var(--sun)"/>
  <g class="pb-stars" fill="#fff7cc"><circle cx="151" cy="34" r="1.4"/><circle cx="310" cy="18" r="1.3"/><circle cx="293" cy="40" r="1"/><circle cx="422" cy="20" r="1.6"/><circle cx="458" cy="44" r="1.1"/><path d="m184 17 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/></g>
  <g fill="var(--cloud)">
    <path d="M77 51q4-9 16-7 8-19 25-8 7-3 12 6 17-1 19 9zM393 56q8-14 24-11 15-28 35-7 13-2 21 8 12 1 17 10z"/>
  </g>
  <path fill="var(--hill)" d="M0 112q47-10 95-18t59-6q21 3 40 4c37-6 60-22 89-16s37-12 66-7l141 8v34H0Z"/>
  <path d="M0 111q87-7 157-12c101-6 183-3 333-6v59H0" fill="var(--sea)"/>
  <g stroke="var(--glint)" stroke-width="2" stroke-linecap="round">
    <use href="#pb-surf" x="106" y="115"/><use href="#pb-surf" x="161" y="136"/><use href="#pb-surf" x="365" y="124"/>
    <path d="M219 99h29m-25 5h17m-21 4h14m-22 5h10m13 9h8m-30 6h18"/>
  </g>
  <path fill="var(--reef)" d="M295 102l26-14 16 2 32-18 32 6 22-8 16 4 51-14v57l-53-3-39-8-36 5-23-6Z"/>
  <path d="M306 96q27-19 47-14l22-12q20 2 25 5l20-7 12 4 58-19v22l-46 16-49-6-48 4z" fill="var(--grove)"/>
  <g fill="var(--pine)"><use href="#pb-fir" transform="translate(332 63) scale(.68)"/><use href="#pb-fir" x="347" y="48"/><use href="#pb-fir" x="432" y="40"/><use href="#pb-fir" transform="translate(454 24) scale(1.32)"/><use href="#pb-fir" x="476" y="39"/></g>
  <path class="pb-stars" d="M368 35 255 44l-15 33 128-36z" fill="url(#pb-beam)"/>
  <path d="M364 43h18l6 44h-31z" fill="#fff3d8"/><path fill="#e36346" d="M362 53h21l1.5 12h-24z"/>
  <path d="M377 43h5l6 44h-7z" fill="#794935" opacity=".18"/>
  <path d="M367 30h12v13h-12Z" fill="#ffde79" stroke="#254b57" stroke-width="2"/>
  <path d="M362 31l11-9 11 9zM360 42h26v4h-26zM370 87V76a3 3 0 0 1 6 0v11z" fill="#244455"/>
  <path d="M373 22v-7l8 2-8 3" fill="#d9533d" stroke="#d9533d"/>
  <path d="M386 75l10-9 10 9v14h-20z" fill="#ffefd0"/><path d="M396 66h17l9 10v13h-16V75" fill="#eeb67f"/>
  <path fill="#ba513a" d="M396 64h18l10 12h-19z"/><path stroke="#ba513a" stroke-width="3" d="m384 76 12-10"/>
  <path d="M394 89V79h5v10M411 79h6v5h-6" fill="var(--window)"/>
  <path d="M379 102q35-20 60-13l51-16v42l-61-9-14 5z" fill="var(--pine)"/>
  <path fill="var(--boat)" d="M155 105h34l-6 7h-22z"/><path d="M172 103V74l-16 29z" fill="#fff9db"/><path d="M174 103V82l11 21z" fill="#ee8261"/>
  <path d="M276 58q5-2 8 2 3-5 8-5m-22-10q-6 0-8 5-4-3-9-1M156 67q4-1 7 3 2-4 6-4" stroke="var(--bird)" stroke-width="2.1" stroke-linecap="round"/>
  <path fill="var(--front)" d="M0 145q97-5 172-3t196-9q69-6 122 1v18H0"/>
  <g stroke="var(--glint)" stroke-width="2" stroke-linecap="round"><use href="#pb-surf" x="312" y="144"/></g>
</svg>`

// The first visit stays vector-only, even on a device without WebGL.
export const studio = `<svg class="pb-studio" aria-hidden="true" viewBox="0 0 400 270" fill="none">
  <defs>
    <g id="pb-table">
      <path d="M3 32V12H56V32" stroke="#895845" stroke-width="4"/>
      <path d="M0 12H59" stroke="#db885b" stroke-width="6" stroke-linecap="round"/>
      <rect x="4" y="-10" width="24" height="17" rx="2" fill="#1a4961"/>
      <path fill="#79ded0" d="M7-7H25V3H7Z"/><path stroke="#246875" stroke-width="3" d="M16 5V10"/>
      <path fill="#23938f" d="M42 24l-1-14q7-6 15 0l-2 14Z"/><path stroke="#29536a" stroke-width="3" d="M48 21V32M39 31H57"/>
      <path d="M35 3V8M32 3H38" stroke="#fef0d3" stroke-width="4"/>
    </g>
    <g id="pb-deck">
      <path fill="#c88a5b" d="M69 0H321V77H69z"/>
      <path fill="#ffe1ae" d="M77 0H313V71H77z"/>
      <rect x="84" y="8" width="222" height="41" rx="2" fill="var(--sea)"/>
      <path d="M111 8V49M137 8V49M162 8V49M228 8V49M253 8V49M278 8V49" stroke="#236476" stroke-width="3"/>
      <path fill="var(--hill)" opacity=".7" d="M85 38Q123 18 166 40L214 47Q245 30 305 35V49H85Z"/>
      <path d="M58 73H332" stroke="#985e42" stroke-width="8" stroke-linecap="round"/>
      <path d="M58 69H332" stroke="#ffecc9" stroke-width="5" stroke-linecap="round"/>
      <use href="#pb-table" x="95" y="35"/><use href="#pb-table" transform="translate(295 35)scale(-1 1)"/>
      <path d="M195 0V10" stroke="#365563" stroke-width="2"/><path fill="#fff4aa" d="M181 18q14-22 28 0Z"/>
      <path fill="#ffe775" opacity=".32" d="M181 18H209L231 66H159Z"/>
    </g>
  </defs>
  <path fill="var(--sky)" d="M12 202V113a72 72 0 0 1 72-72h232a72 72 0 0 1 72 72v89Z"/>
  <path fill="var(--hill)" d="M12 155q22-39 89-32h150q114 4 137-48v119H12Z"/>
  <path fill="var(--pine)" d="M18 183l21-57 20 57H18Zm311-13 21-76 25 76Z"/>
  <path fill="var(--sea)" d="M12 182H388v14c0 69-376 69-376 0Z"/>
  <path d="M81 189V218M141 189V222M254 188V211M313 184V211" stroke="#1e5564" stroke-width="10"/>
  <use href="#pb-deck" y="119"/><use href="#pb-deck" y="44"/>
  <path fill="#22586b" d="M51 43l20-20H320L340 43Z"/><rect x="50" y="41" width="290" height="6" rx="3" fill="#fff1d7"/>
  <path d="M195 22V5" stroke="#255063" stroke-width="3"/><path d="M196 5l17 5-17 5Z" fill="#f37054"/>
  <path stroke="var(--glint)" stroke-linecap="round" stroke-width="3" d="M35 206h23m31 19h25m68 4h32m-48 8h25m143-38h19"/>
  <g transform="translate(286 204)">
    <ellipse cy="19" rx="47" ry="9" fill="#287d89"/><ellipse cy="15" rx="46" ry="8" fill="#ffeba9"/>
    <path fill="#6e9cb2" d="M19 8q25-25 23-5l-7 5q22 16-14 5Z"/>
    <ellipse cy="2" rx="32" ry="14" fill="#98bed2"/><circle cx="-18" cy="-4" r="17" fill="#e1f2f7"/>
    <g fill="#153e54"><circle cx="-26" cy="-6" r="2.1"/><circle cx="-13" cy="-6" r="2.1"/><ellipse cx="-20" rx="3.2" ry="2"/></g>
    <path d="M5 5q10 18 14 4" fill="#588eac" stroke="#588eac" stroke-width="3"/>
  </g>
</svg>`
