import { mkdir, writeFile } from "node:fs/promises";
await mkdir("public/products", { recursive: true });
const drawings = {
  headphones: `<path d="M130 260V190c0-143 240-143 240 0v70" fill="none" stroke="url(#dark)" stroke-width="43"/><path d="M135 246v-51c0-128 230-128 230 0v51" fill="none" stroke="#53606b" stroke-width="9"/><g transform="rotate(-12 140 280)"><rect x="94" y="209" width="91" height="150" rx="43" fill="url(#dark)"/><rect x="109" y="217" width="63" height="132" rx="31" fill="#323b44"/><rect x="168" y="233" width="18" height="102" rx="8" fill="#1b232b"/><path d="M118 244v70" stroke="#65717b" stroke-width="3" stroke-linecap="round"/></g><g transform="rotate(12 360 280)"><rect x="315" y="209" width="91" height="150" rx="43" fill="url(#dark)"/><rect x="328" y="217" width="63" height="132" rx="31" fill="#323b44"/><rect x="314" y="233" width="18" height="102" rx="8" fill="#1b232b"/><circle cx="367" cy="270" r="13" fill="#39454f"/><path d="m365 260-5 11h7l-4 10 12-14h-8l4-7" fill="#91a1af"/></g>`,
  keyboard: `<g transform="translate(35 115) rotate(-5 215 100)"><rect width="430" height="205" rx="17" fill="url(#dark)"/><rect x="7" y="8" width="416" height="186" rx="12" fill="#3d4853"/>${Array.from({ length: 5 }, (_, r) => Array.from({ length: 14 }, (_, c) => `<rect x="${16 + c * 28.5}" y="${18 + r * 33}" width="24" height="27" rx="4" fill="${r === 0 && c === 0 ? "#396cef" : c === 13 ? "#657587" : "#d9dfe5"}"/><text x="${23 + c * 28.5}" y="${36 + r * 33}" font-size="8" font-family="Arial" fill="#586474">${r === 0 ? c + 1 : String.fromCharCode(65 + ((r * 14 + c) % 26))}</text>`).join("")).join("")}<rect x="130" y="150" width="178" height="27" rx="4" fill="#c7d1de"/></g>`,
  mouse: `<g transform="rotate(-20 250 220)"><path d="M162 174c0-124 176-124 176 0v104c0 113-176 113-176 0z" fill="url(#dark)"/><path d="M250 86v140M163 215h174" stroke="#667482" stroke-width="2"/><rect x="239" y="121" width="22" height="60" rx="10" fill="#17212b"/><rect x="245" y="132" width="10" height="35" rx="5" fill="#6f7d89"/><path d="M193 293c23 28 93 28 114 0" stroke="#4667bd" stroke-width="3" fill="none"/></g>`,
  earbuds: `<rect x="120" y="213" width="260" height="153" rx="70" fill="url(#white)" stroke="#d5dce3" stroke-width="2"/><path d="M121 267h258" stroke="#b5c0cc" stroke-width="2"/><circle cx="250" cy="320" r="4" fill="#7aa28b"/><g transform="rotate(-18 185 140)"><ellipse cx="188" cy="124" rx="45" ry="34" fill="url(#white)"/><rect x="199" y="130" width="24" height="83" rx="12" fill="#e6ecf2"/><ellipse cx="158" cy="122" rx="12" ry="17" fill="#28323d"/></g><g transform="rotate(18 310 140)"><ellipse cx="312" cy="124" rx="45" ry="34" fill="url(#white)"/><rect x="279" y="130" width="24" height="83" rx="12" fill="#e6ecf2"/><ellipse cx="342" cy="122" rx="12" ry="17" fill="#28323d"/></g>`,
  charger: `<path d="M225 127V76M275 127V76" stroke="#a8b4c0" stroke-width="15" stroke-linecap="round"/><rect x="159" y="119" width="182" height="215" rx="33" fill="url(#white)" stroke="#d6dce4" stroke-width="2"/><path d="M179 278h142" stroke="#d3dce4"/><rect x="213" y="194" width="31" height="13" rx="6" fill="#273442"/><rect x="257" y="194" width="31" height="13" rx="6" fill="#273442"/><text x="220" y="248" fill="#8191a3" font-family="Arial" font-size="20" font-weight="bold">65W</text><path d="m251 142-9 18h11l-6 16 19-23h-12l5-11" fill="#8294a7"/>`,
  controller: `<path d="M143 145c-44 1-65 89-65 147 0 44 36 61 65 21l40-46h134l40 46c29 40 65 23 65-21 0-58-21-146-65-147-38-5-41 17-107 17s-69-22-107-17z" fill="url(#white)" stroke="#c9d3df" stroke-width="2"/><path d="M179 193h142l-19 65H198z" fill="#25313e"/><circle cx="198" cy="239" r="29" fill="#1c2835"/><circle cx="198" cy="239" r="20" fill="#3b4c5c"/><circle cx="294" cy="239" r="29" fill="#1c2835"/><circle cx="294" cy="239" r="20" fill="#3b4c5c"/><path d="M140 174v45m-22-23h44" stroke="#2f3c49" stroke-width="13" stroke-linecap="round"/>${[
    [359, 178],
    [338, 199],
    [380, 199],
    [359, 220],
  ]
    .map(
      ([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="8" fill="${["#55a792", "#d68c8b", "#79a7d2", "#dbc56c"][i]}"/>`,
    )
    .join("")}<path d="M224 176h52" stroke="#497bf2" stroke-width="4"/>`,
  watch: `<rect x="207" y="40" width="86" height="340" rx="32" fill="#879d90"/><rect x="178" y="127" width="144" height="177" rx="39" fill="url(#dark)" stroke="#657774" stroke-width="7"/><rect x="187" y="136" width="126" height="159" rx="31" fill="#132027"/><circle cx="250" cy="213" r="43" fill="none" stroke="#3a9c8e" stroke-width="9" stroke-dasharray="205 65"/><circle cx="250" cy="213" r="29" fill="none" stroke="#7b8cf1" stroke-width="7" stroke-dasharray="135 50"/><text x="228" y="220" fill="white" font-size="19" font-family="Arial">10:09</text><rect x="325" y="182" width="10" height="26" rx="4" fill="#6a7d79"/>`,
  speaker: `<rect x="147" y="84" width="206" height="278" rx="63" fill="url(#dark)"/><rect x="158" y="96" width="184" height="249" rx="56" fill="url(#mesh)"/><ellipse cx="250" cy="98" rx="64" ry="18" fill="#2c3944"/><path d="M223 96h12m9 0h12m9 0h12" stroke="#8999a7" stroke-width="2"/><path d="M192 327c35 15 81 15 116 0" stroke="#4f77cd" stroke-width="4" fill="none"/><rect x="238" y="212" width="25" height="36" rx="5" fill="#bac5cf"/><path d="m251 218-7 12h8l-4 11 11-16h-8l4-7" fill="#3c4c5c"/>`,
  phone: `<g transform="rotate(12 250 220)"><rect x="162" y="55" width="176" height="330" rx="31" fill="#829baf" stroke="#607c92" stroke-width="4"/><rect x="174" y="67" width="76" height="84" rx="22" fill="#a1b4c5"/>${[
    [194, 89],
    [228, 89],
    [194, 124],
  ]
    .map(
      ([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="13" fill="#1a2936" stroke="#6c8397" stroke-width="3"/><circle cx="${x - 2}" cy="${y - 3}" r="5" fill="#48667d"/>`,
    )
    .join(
      "",
    )}<circle cx="250" cy="245" r="48" fill="none" stroke="#b9c9d6" stroke-width="7"/><path d="M250 300v26" stroke="#b9c9d6" stroke-width="7" stroke-linecap="round"/></g>`,
};
for (const [name, art] of Object.entries(drawings)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="430" viewBox="0 0 500 430"><defs><linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#657380"/><stop offset=".35" stop-color="#34414d"/><stop offset="1" stop-color="#111b25"/></linearGradient><linearGradient id="white" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fff"/><stop offset=".65" stop-color="#e4eaf0"/><stop offset="1" stop-color="#bdcad6"/></linearGradient><pattern id="mesh" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#35424f"/><circle cx="2" cy="2" r="1" fill="#17232d"/></pattern><filter id="shadow" x="-50%" y="-30%" width="200%" height="190%"><feDropShadow dx="7" dy="17" stdDeviation="12" flood-color="#233245" flood-opacity=".19"/></filter></defs><g filter="url(#shadow)">${art}</g></svg>`;
  await writeFile("public/products/" + name + ".svg", svg);
}
console.log("Nine original vector product illustrations created.");
