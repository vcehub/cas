/**
 * A picture of the calculator's screen as it stands: the 320 by 528 element, drawn at `scale` times its size. As the
 * picture on /cas (features/cas/screen/capture.ts), the DOM is copied with every computed style written inline and
 * drawn through an SVG foreignObject. That route cannot load files, so images (img sources and CSS
 * backgrounds) and the fonts are fetched here and embedded as data URLs first. Canvases (the graph) become images.
 */
export async function classpadScreenPng(el: HTMLElement, scale = 3): Promise<Blob> {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const clone = el.cloneNode(true) as HTMLElement;
  const families = new Set<string>();
  const urls = new Set<string>();
  inlineStyles(el, clone, families, urls);
  const data = await toDataUrls(urls);
  const swap = (css: string) => css.replace(/url\(("?)([^")]+)\1\)/g, (m, _q, u: string) => (data.get(u) ? `url("${data.get(u)}")` : m));
  for (const node of [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))]) {
    const style = node.getAttribute("style");
    if (style?.includes("url(")) node.setAttribute("style", swap(style));
    if (node instanceof HTMLImageElement) {
      const u = node.getAttribute("src");
      if (u && data.get(u)) node.setAttribute("src", data.get(u)!);
      node.removeAttribute("srcset");
    }
  }
  const fonts = await fontFaces(families);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">` +
    `<foreignObject x="0" y="0" width="${w}" height="${h}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml"><style>${fonts}</style>${new XMLSerializer().serializeToString(clone)}</div>` +
    `</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("No canvas");
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No image"))), "image/png"));
}

function inlineStyles(src: Element, dst: Element, families: Set<string>, urls: Set<string>) {
  if (src instanceof HTMLCanvasElement && dst instanceof HTMLCanvasElement) {
    const img = document.createElement("img");
    img.src = src.toDataURL("image/png");
    const cs = getComputedStyle(src);
    img.setAttribute("style", `position:${cs.position};left:${cs.left};top:${cs.top};width:${cs.width};height:${cs.height}`);
    dst.replaceWith(img);
    return;
  }
  const cs = getComputedStyle(src);
  let css = "";
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i]!;
    css += `${p}:${cs.getPropertyValue(p)};`;
  }
  dst.setAttribute("style", css);
  for (const f of cs.fontFamily.split(",")) families.add(f.trim().replace(/^["']|["']$/g, ""));
  for (const m of css.matchAll(/url\(("?)([^")]+)\1\)/g)) if (!m[2]!.startsWith("data:")) urls.add(m[2]!);
  if (src instanceof HTMLImageElement) {
    const u = src.getAttribute("src");
    if (u && !u.startsWith("data:")) urls.add(u);
  }
  const a = Array.from(src.children);
  const b = Array.from(dst.children);
  a.forEach((child, i) => {
    if (b[i]) inlineStyles(child, b[i]!, families, urls);
  });
  // A clone is not scrolled, so shift its contents by the scroll instead.
  if (src.scrollTop || src.scrollLeft) {
    b.forEach((child, i) => {
      const t = getComputedStyle(a[i]!).transform;
      const shift = `translate(${-src.scrollLeft}px,${-src.scrollTop}px)`;
      child.setAttribute("style", `${child.getAttribute("style")}transform:${shift}${t === "none" ? "" : ` ${t}`};`);
    });
  }
}

const blobUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

async function toDataUrls(urls: Set<string>): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  await Promise.all(
    Array.from(urls).map(async (u) => {
      try {
        out.set(u, await blobUrl(await (await fetch(u)).blob()));
      } catch {
        /* leave the reference as it is */
      }
    }),
  );
  return out;
}

/** The @font-face rules of the families the screen uses, with their files embedded. */
async function fontFaces(families: Set<string>): Promise<string> {
  const rules: { css: string; base: string }[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of Array.from(list)) {
      if (r instanceof CSSFontFaceRule && families.has(r.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "")))
        rules.push({ css: r.cssText, base: sheet.href ?? document.baseURI });
    }
  }
  const parts = await Promise.all(
    rules.map(async ({ css, base }) => {
      const found = Array.from(css.matchAll(/url\(("?)([^")]+)\1\)/g)).map((m) => m[2]!);
      let out = css;
      for (const u of found) {
        try {
          const abs = new URL(u, base).href;
          out = out.split(u).join(await blobUrl(await (await fetch(abs)).blob()));
        } catch {
          /* keep the reference */
        }
      }
      return out;
    }),
  );
  return parts.join("\n");
}
