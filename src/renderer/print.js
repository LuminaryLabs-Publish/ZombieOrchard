// Plate artwork and the paper stock shared by the field guide and seed packet.
function branch() {
  const leaf = (x, y, angle, size) => `
    <g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
      <path d="M0 0 Q12 -25 36 -23 L48 -26 Q37 1 0 0" fill="#31503c"/>
      <path d="M2 -1 Q22 -10 44 -23 M12 -6L15 -14 M18 -9L28 -6 M25 -13L28 -19" fill="none" stroke="#eacb90" stroke-width="1.2"/>
    </g>`;
  return `<path d="M17 54Q82 36 143 71L141 75Q84 41 17 54Z" fill="#384c32"/>
    ${leaf(41, 49, -134, 0.72)}${leaf(54, 50, 206, 0.64)}${leaf(78, 53, -118, 0.89)}
    ${leaf(88, 55, 193, 0.96)}${leaf(107, 59, -81, 0.77)}${leaf(120, 63, 177, 0.75)}
    <path d="M61 49Q59 34 37 26M80 52L108 40M78 55L76 71" fill="none" stroke="#324937" stroke-width="1.5"/>
    <g fill="#a23526"><circle cx="37" cy="26" r="5"/><circle cx="109" cy="39" r="5"/><circle cx="78" cy="72" r="4"/></g>`;
}
export function crest() {
  const frond = branch();
  return `<svg class="crest" aria-hidden="true" viewBox="0 0 320 100">
      ${frond}<g transform="translate(320 0) scale(-1 1)">${frond}</g>
      <path fill="#354731" d="M160 33Q159 15 147 8L155 6Q162 15 162 24Q177 2 201 8Q190 27 164 25L164 33Z"/>
      <path fill="#922619" d="M161 31C132 17 108 43 132 75C137 82 143 88 153 85L159 84Q179 92 189 71C205 39 190 18 161 31Z"/>
      <path fill="#b84022" d="M160 34C132 22 124 47 133 62C137 74 146 76 156 74L163 75C184 76 187 53 187 48C187 28 174 27 160 34Z"/>
      <path fill="#ebcb8e" d="M134 49Q138 32 151 35Q139 39 134 49 M144 52Q157 56 154 62Q143 69 144 52 M174 52Q162 56 165 62Q175 69 174 52 M159 62L156 68H163Z"/>
      <path d="M146 72L152 74L157 72L161 75L167 72L170 74L176 70 M150 70L150 76 M157 71L156 77 M164 71L164 77 M170 70L172 75" stroke="#f4d999" stroke-width="1.4" fill="none"/>
      <path stroke="#713e22" stroke-width="1.2" d="M1 84H65L70 89H132M188 89H250L255 84H319" fill="none"/>
  </svg>`;
}
export function seedPacket() {
  return `<h1>${crest()}
    <svg class="packet" role="img" aria-label="Zombie Orchard" viewBox="0 0 400 163">
      <defs><path id="bow" d="M16 83Q200 53 384 83"/></defs>
      <text fill="#1e392b"><textPath textLength="368" lengthAdjust="spacingAndGlyphs" href="#bow">ZOMBIE</textPath></text>
      <text fill="#922a1e" x="9" y="151" textLength="381" lengthAdjust="spacingAndGlyphs">ORCHARD</text>
    </svg></h1>
    <div class="flourish" aria-hidden="true"><i></i></div>`;
}

// A single repeatable, unlit print texture. It is never tied to the gameplay RNG.
export function paper(root, sheet) {
  let seed = sheet.paperSeed;
  const next = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stock = document.createElement("canvas");
  stock.width = stock.height = 256;
  const c = stock.getContext("2d");
  for (let i = 0; i < 24000; ++i) {
    c.fillStyle = next() < 0.56 ? "#5b321512" : "#fffce026";
    c.fillRect(next() * 256, next() * 256, 0.55 + next(), 0.8 + next());
  }
  c.lineWidth = 0.6;
  for (let i = 0; i < 550; i++) {
    const x = next() * 256,
      y = next() * 256;
    c.strokeStyle = i % 2 ? "#5229112a" : "#fff7b957";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + next() * 3,
      y - 1,
      x + next() * 5,
      y + next() * 4 - 2,
    );
    c.stroke();
  }
  const points = [];
  for (let edge = 0; edge < 4; edge++) {
    for (let i = 0; i < 56; i++) {
      const offset = (i / 56) * 100,
        tear = next() * 0.68 + (i === 13 || i === 45 ? 1.21 : 0);
      const [x, y] = [
        [offset, tear],
        [100 - tear, offset],
        [100 - offset, 100 - tear],
        [tear, 100 - offset],
      ][edge];
      points.push(x.toFixed(2) + "% " + y.toFixed(2) + "%");
    }
  }
  // Keep a short handle in the inherited property instead of inline pixels.
  stock.toBlob((blob) => {
    if (blob)
      root.style.setProperty(
        "--fibre",
        "url(" + URL.createObjectURL(blob) + ")",
      );
  });
  root.style.setProperty("--paper-edge", "polygon(" + points.join(",") + ")");
  root.style.setProperty("--hit", sheet.touch + "px");
}
