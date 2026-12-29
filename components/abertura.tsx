// Abertura: o logo se constrói e a página aparece por dentro dele (íris). Toca uma vez por sessão, só na página inicial.
// Um relógio só, sem biblioteca e antes do JavaScript da página. A geometria foi medida no logo oficial, numa caixa de 256.
// Quem pede menos movimento vai direto para a página; clique ou tecla pula. No começo da íris dispara "app:preloader-done",
// e as animações de CSS da página, que estavam paradas, começam junto. Para rever: abrir a página com ?abertura no endereço.
type Peca = { d: string; cor: string; linha?: number; reta?: number; x?: number; y?: number };
type Marca = { fundo: string; acento: string; texto: string; peso: number; fonte: string; espaco: number; nome: string[][]; frase: string; onde: string; espera?: string; foco: number[]; pop: Peca[]; tracos: Peca[]; frente?: number; imagem?: { src: string; x: number; y: number; l: number; a: number } };

const MARCA: Marca = {onde: "^/?$", fundo: "#0C0E14", acento: "#0FA968", texto: "#ffffff", peso: 600, fonte: "\"Outfit Variable\",sans-serif", espaco: -0.03, nome: [["ZapFunnel","#ffffff"]], frase: "O WhatsApp dentro do seu funil", foco: [132,122], frente: 1, pop: [{d: "M122.5 231.7A110 110 0 1 0 20.3 129.5L25.8 209.2Q25.3 226.7 42.8 226.2Z", cor: "#0FA968", x: 130, y: 122}], tracos: [{d: "M70 77Q70 70 77 70L179 70Q186 70 186 77L186 88Q186 95 180.7 99.5L130.3 142.5Q125 147 132 147L161 147Q168 147 168 154L168 167Q168 174 161 174L95 174Q88 174 88 167L88 156Q88 149 93.3 144.5L143.7 101.5Q149 97 142 97L77 97Q70 97 70 90Z", cor: "#0C0E14"}]};

function motor(M: Marca) {
  const raiz = document.getElementById("abertura")!;
  const html = document.documentElement;
  const avisa = () => window.dispatchEvent(new CustomEvent("app:preloader-done"));
  let toca = new RegExp(M.onde).test(location.pathname) && document.visibilityState !== "hidden" && !matchMedia("(prefers-reduced-motion: reduce)").matches && !/bot|crawl|spider|lighthouse|headless/i.test(navigator.userAgent);
  try {
    if (toca && sessionStorage.getItem("abertura") && !/[?&]abertura/.test(location.search)) toca = false;
    if (toca) sessionStorage.setItem("abertura", "1");
  } catch { toca = false; }
  if (!toca) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", avisa);
    else avisa();
    return;
  }
  raiz.style.display = "block";
  html.setAttribute("data-abrindo", "");

  const um = <T extends Element>(s: string) => raiz.querySelector(s) as unknown as T;
  const todos = <T extends Element>(s: string) => Array.from(raiz.querySelectorAll(s)) as unknown as T[];
  const simbolo = um<SVGGElement>(".ab-simbolo"), pops = todos<SVGGElement>(".ab-pop"), tracos = todos<SVGPathElement>(".ab-traco"), formas = todos<SVGPathElement>(".ab-forma");
  const ponta = um<SVGCircleElement>(".ab-ponta"), pulso = um<SVGCircleElement>(".ab-pulso"), regua = um<SVGTextElement>(".ab-regua"), nome = um<SVGGElement>(".ab-nome"), frase = um<SVGTextElement>(".ab-frase");
  const furo = um<SVGCircleElement>(".ab-furo"), aro = um<SVGCircleElement>(".ab-aro"), imagem = raiz.querySelector<SVGImageElement>(".ab-imagem");
  let imagemPronta = !imagem;
  if (imagem) { imagem.addEventListener("load", () => { imagemPronta = true; }); imagem.setAttribute("href", imagem.dataset.src!); }

  // o nome entra letra por letra; a posição de cada uma vem do texto inteiro, medido na fonte do site
  const L = innerWidth, A = innerHeight, grande = Math.max(150, Math.min(L * 0.42, A * 0.34, 250)) / 256;
  const cores = M.nome.flatMap(([t, c]) => Array.from(t).map(() => c));
  const letras = Array.from(regua.textContent || "").map((t, i) => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "text");
    l.textContent = t; l.setAttribute("fill", cores[i]); l.setAttribute("opacity", "0"); l.setAttribute("dominant-baseline", "central");
    nome.appendChild(l); return l;
  });
  let alvo = { e: 0.27, x: 0, k: 1 };
  const mede = () => {
    const larg = regua.getComputedTextLength(), k = Math.min(1.35, (L * 0.86) / (larg + 84)), inicio = regua.getStartPositionOfChar(0).x;
    alvo = { e: 0.27 * k, x: -((larg + 16) / 2) * k, k };
    letras.forEach((l, i) => { l.setAttribute("x", String((84 - (larg + 84) / 2 + regua.getStartPositionOfChar(i).x - inicio) * k)); l.setAttribute("font-size", String(46 * k)); });
  };
  mede();

  const lim = (v: number) => Math.max(0, Math.min(1, v)), sai = (v: number) => 1 - (1 - v) ** 3, vai = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2), volta = (v: number) => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
  const lugar = (p: number) => {
    const e = grande + (alvo.e - grande) * p, x = alvo.x * p;
    simbolo.setAttribute("transform", `translate(${x} 0) scale(${e}) translate(-128 -128)`);
    return { x: L / 2 + x + (M.foco[0] - 128) * e, y: A / 2 + (M.foco[1] - 128) * e };
  };
  const comprimento = tracos[0].getTotalLength();

  // tempos em segundos: a) destaque  b) traço  c) conjunto e nome  d) frase  e) espera das fontes  f) íris
  const T = { a: 0.05, b: 0.35, bd: 0.95, c: 1.3, cd: 0.5, d: 1.95, f: 2.4, fd: 0.8 };
  const passos: [number, number, (v: number) => void][] = [
    ...pops.map((g, i): [number, number, (v: number) => void] => {
      const cx = Number(g.dataset.x), cy = Number(g.dataset.y);
      return [T.a + i * 0.12, 0.5, (v) => g.setAttribute("transform", `translate(${cx} ${cy}) scale(${v ? Math.max(0, volta(v)) : 0}) translate(${-cx} ${-cy})`)];
    }),
    [T.b, T.bd, (v) => {
      const p = vai(v), n = tracos[0].getPointAtLength(comprimento * p);
      tracos.forEach((t) => { t.setAttribute("stroke-dashoffset", String(1.02 * (1 - p))); t.setAttribute("visibility", v ? "visible" : "hidden"); });
      ponta.setAttribute("cx", String(n.x)); ponta.setAttribute("cy", String(n.y)); ponta.setAttribute("opacity", v > 0 && v < 1 ? "1" : "0");
    }],
    [T.b + T.bd * 0.72, 0.42, (v) => {
      for (const f of formas) f.setAttribute("fill-opacity", String(v));
      tracos.forEach((t) => { if (!t.dataset.fica) t.setAttribute("stroke-opacity", String(1 - v * v)); });
      if (imagem) imagem.setAttribute("opacity", String(imagemPronta ? v : 0));
    }],
    [T.b + T.bd * 0.9, 0.6, (v) => { pulso.setAttribute("r", String(90 + 110 * sai(v))); pulso.setAttribute("opacity", v > 0 && v < 1 ? String(0.5 * (1 - v)) : "0"); }],
    [T.c, T.cd, (v) => { lugar(vai(v)); }],
    ...letras.map((l, i): [number, number, (v: number) => void] => [T.c + 0.36 + (i * Math.min(0.024, 0.3 / letras.length)), 0.42, (v) => { l.setAttribute("opacity", String(v)); l.setAttribute("transform", `translate(0 ${26 * (1 - sai(v))})`); }]),
    [T.d, 0.4, (v) => { frase.setAttribute("opacity", String(v * 0.8)); frase.setAttribute("y", String(58 * alvo.k + 8)); }],
    [T.f, T.fd, (v) => {
      if (!v) return;
      if (html.hasAttribute("data-abrindo")) { html.removeAttribute("data-abrindo"); avisa(); }
      const c = lugar(1), r = (Math.hypot(Math.max(c.x, L - c.x), Math.max(c.y, A - c.y)) + 4) * v * v * (3 - 2 * v);
      for (const o of [furo, aro]) { o.setAttribute("cx", String(c.x)); o.setAttribute("cy", String(c.y)); o.setAttribute("r", String(r)); }
      aro.setAttribute("stroke-width", String(18 * (1 - v)));
    }],
  ];

  let t = 0, antes = 0, espera = 0, fontes = !document.fonts, acabou = false;
  const pula = () => { if (t < T.f) { t = T.f; fontes = true; } };
  const fim = () => {
    if (acabou) return;
    acabou = true; raiz.style.display = "none"; removeEventListener("keydown", pula);
    if (html.hasAttribute("data-abrindo")) { html.removeAttribute("data-abrindo"); avisa(); }
  };
  if (document.fonts) {
    const e = getComputedStyle(regua), remede = () => { if (t < T.f) mede(); };
    document.fonts.addEventListener("loadingdone", remede);
    void Promise.all([document.fonts.load(`${e.fontWeight} 46px ${e.fontFamily}`, regua.textContent || "a"), document.fonts.ready]).catch(() => null).then(() => { fontes = true; remede(); });
  }
  raiz.addEventListener("click", pula); addEventListener("keydown", pula); setTimeout(fim, 9000);
  const quadro = (agora: number) => {
    if (acabou) return;
    const d = antes ? Math.min(0.05, (agora - antes) / 1000) : 0;
    antes = agora;
    // só abre a íris com as fontes (e a imagem do logo) prontas, e espera no máximo 1,2 segundo por elas
    if (t < T.f && t + d >= T.f && !(fontes && imagemPronta && !(M.espera && document.querySelector(M.espera))) && espera < 1.2) espera += d;
    else t += d;
    for (const [de, dura, faz] of passos) faz(lim((t - de) / dura));
    if (t >= T.f + T.fd) fim();
    else requestAnimationFrame(quadro);
  };
  for (const [, , faz] of passos) faz(0);
  requestAnimationFrame(quadro);
}

const CSS = `#abertura{display:none;position:fixed;inset:0;z-index:2147483646;cursor:pointer;margin:0;padding:0}#abertura svg{display:block;overflow:visible;max-width:none}#abertura text{font-family:${MARCA.fonte};font-weight:${MARCA.peso};letter-spacing:${MARCA.espaco}em;text-transform:none;white-space:pre}#abertura .ab-frase{font-family:inherit;font-weight:500;letter-spacing:0}html[data-abrindo]{overflow:hidden}html[data-abrindo] body *{animation-play-state:paused!important}@media print{#abertura{display:none!important}}`;
const traco = (p: Peca) => p.linha
  ? `<path class="ab-traco" data-fica="1" visibility="hidden" d="${p.d}" fill="none" stroke="${p.cor}" stroke-width="${p.linha}" stroke-linejoin="round" stroke-linecap="${p.reta ? "butt" : "round"}" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1.02"/>`
  : `<path class="ab-forma" d="${p.d}" fill="${p.cor}" fill-rule="evenodd" fill-opacity="0"/><path class="ab-traco" visibility="hidden" d="${p.d}" fill="none" stroke="${p.cor}" stroke-width="7" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1.02"/>`;
const pop = (p: Peca) => `<g class="ab-pop" data-x="${p.x}" data-y="${p.y}" transform="scale(0)"><path d="${p.d}" ${p.linha ? `fill="none" stroke="${p.cor}" stroke-width="${p.linha}" stroke-linecap="${p.reta ? "butt" : "round"}" stroke-linejoin="round"` : `fill="${p.cor}" fill-rule="evenodd"`}/></g>`;
const foto = MARCA.imagem ? `<image class="ab-imagem" data-src="${MARCA.imagem.src}" x="${MARCA.imagem.x}" y="${MARCA.imagem.y}" width="${MARCA.imagem.l}" height="${MARCA.imagem.a}" opacity="0"/>` : "";
// na maioria das marcas o destaque fica na frente do traço; com `frente`, o traço cobre o destaque
const desenho = MARCA.frente ? [...MARCA.pop.map(pop), ...MARCA.tracos.map(traco)] : [...MARCA.tracos.map(traco), ...MARCA.pop.map(pop)];
const HTML = `<style>${CSS}</style><div id="abertura" aria-hidden="true" translate="no"><svg width="100%" height="100%"><defs><mask id="ab-mascara" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="#fff"/><circle class="ab-furo" r="0" fill="#000"/></mask></defs><g mask="url(#ab-mascara)"><rect width="100%" height="100%" fill="${MARCA.fundo}"/><svg x="50%" y="50%" width="1" height="1"><g class="ab-simbolo"><circle class="ab-pulso" cx="128" cy="128" r="90" fill="none" stroke="${MARCA.acento}" stroke-width="5" opacity="0"/>${desenho.join("")}${foto}<circle class="ab-ponta" r="8" fill="${MARCA.acento}" opacity="0"/></g><text class="ab-regua" font-size="46" opacity="0">${MARCA.nome.map((n) => n[0]).join("")}</text><g class="ab-nome"></g><text class="ab-frase" y="66" text-anchor="middle" font-size="15" fill="${MARCA.texto}" opacity="0">${MARCA.frase}</text></svg></g><circle class="ab-aro" r="0" fill="none" stroke="${MARCA.acento}" stroke-width="0"/></svg></div><script>(${motor.toString()})(${JSON.stringify(MARCA)})</script>`;

export default function Abertura() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: HTML montado aqui mesmo, só com constantes da marca
  return <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HTML }} />;
}
