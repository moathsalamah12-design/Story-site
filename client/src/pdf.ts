// Client-side PDF export: pages are rendered on canvas (the browser shapes
// Arabic RTL text correctly) and embedded as JPEGs into a hand-written PDF.

export interface PdfChapter {
  idx: number;
  title: string;
  content: string;
  imageUrl: string | null;
}

export interface PdfBook {
  language?: "ar" | "en";
  title: string;
  summary: string;
  characters: { name: string; role: string; description: string }[];
  coverUrl: string | null;
  wordCount: number;
}

const W = 1000;
const H = 1414; // A4 ratio at ~120dpi
const MARGIN = 84;

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function newPage(en = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#fdfaf2";
  ctx.fillRect(0, 0, W, H);
  ctx.direction = en ? "ltr" : "rtl";
  return [canvas, ctx];
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  // Blurred fill so the page is full, then the whole image uncropped.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const coverScale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const cw = img.naturalWidth * coverScale;
  const ch = img.naturalHeight * coverScale;
  try {
    ctx.filter = "blur(28px) brightness(0.75)";
  } catch {
    /* filter unsupported: plain fill below still works */
  }
  ctx.drawImage(img, x + (w - cw) / 2, y + (h - ch) / 2, cw, ch);
  ctx.filter = "none";
  const fitScale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const fw = img.naturalWidth * fitScale;
  const fh = img.naturalHeight * fitScale;
  ctx.drawImage(img, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh);
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWatermark(ctx: CanvasRenderingContext2D, en = false) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.font = en ? "700 92px Georgia, serif" : "700 92px Amiri, serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(11, 80, 120, 0.10)";
  ctx.fillText(en ? "Story Site" : "موقع قصص", 0, 0);
  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D, pageNo: number, premium: boolean, en = false) {
  ctx.save();
  ctx.font = "24px 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = "rgba(60, 70, 80, 0.75)";
  ctx.textAlign = "center";
  ctx.fillText(String(pageNo), W / 2, H - 38);
  if (!premium) {
    ctx.textAlign = en ? "left" : "right";
    ctx.font = "20px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(
      en ? "© Story Site — All rights reserved" : "© موقع قصص — جميع الحقوق محفوظة",
      en ? MARGIN : W - MARGIN,
      H - 38,
    );
  }
  ctx.restore();
}

export async function buildBookPdf(
  book: PdfBook,
  chapters: PdfChapter[],
  premium: boolean,
  onProgress: (done: number, totalEstimate: number) => void,
): Promise<Blob> {
  const en = book.language === "en";
  const serif = en ? "Georgia, serif" : "Amiri, serif";
  const align: CanvasTextAlign = en ? "left" : "right";
  const textX = en ? MARGIN : W - MARGIN;
  const pages: Uint8Array[] = [];
  let pageNo = 0;
  const totalEstimate = chapters.length * 6 + 4;

  const push = async (canvas: HTMLCanvasElement, withFooter = true) => {
    pageNo += 1;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      if (!premium) drawWatermark(ctx, en);
      if (withFooter) drawFooter(ctx, pageNo, premium, en);
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob) throw new Error("تعذّر تجهيز صفحة من الكتاب");
    pages.push(new Uint8Array(await blob.arrayBuffer()));
    onProgress(pageNo, totalEstimate);
    // Yield so the progress UI can paint on long books.
    await new Promise((r) => setTimeout(r, 0));
  };

  // Cover page
  {
    const [canvas, ctx] = newPage(en);
    const cover = book.coverUrl ? await loadImage(book.coverUrl) : null;
    if (cover) {
      drawImageContain(ctx, cover, 0, 0, W, H);
      const grad = ctx.createLinearGradient(0, H * 0.55, 0, H);
      grad.addColorStop(0, "rgba(3,20,31,0)");
      grad.addColorStop(1, "rgba(3,20,31,0.88)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.55, W, H * 0.45);
      ctx.fillStyle = "#ffffff";
    } else {
      ctx.fillStyle = "#06283d";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#eaf6ff";
    }
    ctx.textAlign = "center";
    ctx.font = `700 84px ${serif}`;
    const titleLines = wrapLines(ctx, book.title, W - MARGIN * 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, H - 240 + i * 104 - (titleLines.length - 1) * 52);
    });
    if (!premium) {
      ctx.font = "28px 'IBM Plex Sans Arabic', sans-serif";
      ctx.fillText(en ? "Made on Story Site" : "صُنع في موقع قصص", W / 2, H - 92);
    }
    await push(canvas, false);
  }

  // Summary + characters page(s)
  {
    let [canvas, ctx] = newPage(en);
    let y = MARGIN + 40;
    const heading = (text: string) => {
      ctx.font = `700 52px ${serif}`;
      ctx.fillStyle = "#06283d";
      ctx.textAlign = align;
      ctx.fillText(text, textX, y);
      y += 30;
      ctx.fillStyle = "#c9a24b";
      ctx.fillRect(en ? MARGIN : W - MARGIN - 150, y, 150, 4);
      y += 58;
    };
    const body = async (text: string, size = 31, gap = 34) => {
      ctx.font = `${size}px ${serif}`;
      ctx.fillStyle = "#1d2b33";
      ctx.textAlign = align;
      for (const para of text.split(/\n\s*\n/).filter(Boolean)) {
        for (const line of wrapLines(ctx, para.trim(), W - MARGIN * 2)) {
          if (y > H - MARGIN - 40) {
            await push(canvas);
            [canvas, ctx] = newPage(en);
            y = MARGIN + 40;
            ctx.font = `${size}px ${serif}`;
            ctx.fillStyle = "#1d2b33";
            ctx.textAlign = align;
          }
          ctx.fillText(line, textX, y);
          y += size * 1.75;
        }
        y += gap;
      }
    };
    heading(en ? "Book Summary" : "ملخص الكتاب");
    await body(book.summary);
    if (book.characters.length) {
      y += 26;
      heading(en ? "Characters" : "الشخصيات");
      for (const c of book.characters) {
        await body(`${c.name} — ${c.role}`, 34, 6);
        if (c.description) await body(c.description, 29, 30);
      }
    }
    await push(canvas);
  }

  // Chapters: full-page illustration BEFORE each chapter, then the text.
  for (const chapter of chapters) {
    const img = chapter.imageUrl ? await loadImage(chapter.imageUrl) : null;
    {
      const [canvas, ctx] = newPage(en);
      if (img) {
        drawImageContain(ctx, img, 0, 0, W, H);
        const grad = ctx.createLinearGradient(0, H * 0.62, 0, H);
        grad.addColorStop(0, "rgba(3,20,31,0)");
        grad.addColorStop(1, "rgba(3,20,31,0.85)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, H * 0.62, W, H * 0.38);
        ctx.fillStyle = "#ffffff";
      } else {
        ctx.fillStyle = "#06283d";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#eaf6ff";
      }
      ctx.textAlign = "center";
      ctx.font = "600 40px 'IBM Plex Sans Arabic', sans-serif";
      ctx.fillText(en ? `Chapter ${chapter.idx + 1}` : `الفصل ${chapter.idx + 1}`, W / 2, H - 250);
      ctx.font = `700 68px ${serif}`;
      const lines = wrapLines(ctx, chapter.title, W - MARGIN * 2);
      lines.forEach((line, i) => ctx.fillText(line, W / 2, H - 160 + i * 86));
      await push(canvas, false);
    }

    let [canvas, ctx] = newPage(en);
    let y = MARGIN + 30;
    ctx.textAlign = "center";
    ctx.font = "600 30px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = "#0b6fa4";
    ctx.fillText(en ? `Chapter ${chapter.idx + 1}` : `الفصل ${chapter.idx + 1}`, W / 2, y);
    y += 74;
    ctx.font = `700 56px ${serif}`;
    ctx.fillStyle = "#06283d";
    for (const line of wrapLines(ctx, chapter.title, W - MARGIN * 2)) {
      ctx.fillText(line, W / 2, y);
      y += 78;
    }
    y += 26;

    const paragraphs = chapter.content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    for (const para of paragraphs) {
      const isDialogue =
        para.startsWith("«") || para.startsWith('"') || para.startsWith("“");
      ctx.font = `33px ${serif}`;
      ctx.fillStyle = "#1d2b33";
      ctx.textAlign = align;
      const lines = wrapLines(ctx, para, W - MARGIN * 2 - (isDialogue ? 26 : 0));
      for (const line of lines) {
        if (y > H - MARGIN - 30) {
          await push(canvas);
          [canvas, ctx] = newPage(en);
          y = MARGIN + 40;
          ctx.font = `33px ${serif}`;
          ctx.fillStyle = "#1d2b33";
          ctx.textAlign = "right";
        }
        ctx.fillText(line, W - MARGIN - (isDialogue ? 26 : 0), y);
        y += 62;
      }
      y += 30; // spaced paragraphs, novel style
    }
    await push(canvas);
  }

  return assemblePdf(pages);
}

function assemblePdf(jpegs: Uint8Array[]): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };

  const pageW = 595;
  const pageH = 842;
  const objectCount = 2 + jpegs.length * 3;

  add("%PDF-1.4\n");
  // 1: catalog, 2: pages
  offsets[1] = length;
  add("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  const kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets[2] = length;
  add(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${jpegs.length} >>\nendobj\n`);

  jpegs.forEach((jpeg, i) => {
    const pageObj = 3 + i * 3;
    const contentObj = pageObj + 1;
    const imageObj = pageObj + 2;
    offsets[pageObj] = length;
    add(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
        `/Resources << /XObject << /Im${i} ${imageObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`,
    );
    const stream = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im${i} Do Q`;
    offsets[contentObj] = length;
    add(`${contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
    offsets[imageObj] = length;
    add(
      `${imageObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    );
    add(jpeg);
    add("\nendstream\nendobj\n");
  });

  const xrefAt = length;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objectCount; i++) {
    xref += `${String(offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  add(xref);
  add(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
