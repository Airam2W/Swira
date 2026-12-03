const palette = {
  ink: [24, 58, 53],
  body: [69, 92, 83],
  muted: [112, 132, 123],
  green: [32, 140, 119],
  greenPale: [237, 248, 242],
  blue: [68, 127, 169],
  bluePale: [239, 246, 250],
  line: [222, 235, 228],
  red: [199, 91, 103],
  orange: [202, 142, 64],
};

function pdfText(value) {
  return String(value ?? "")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0E\uFE0F\u200D]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function safeFilename(value, lang) {
  const name = pdfText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const prefix = lang === "en" ? "swira-guide" : lang === "nah" ? "swira-tlayekanalistli" : "guia-swira";
  return `${prefix}-${name || "salud"}.pdf`;
}

export async function downloadGuidePdf({ profile, guide, lang, t, summary, explanations, recommendations }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const width = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 20;
  const profileName = pdfText([profile?.name, profile?.paternalSurname, profile?.maternalSurname].filter(Boolean).join(" "));
  const title = pdfText(t.results.greeting.replace("{name}", profileName));
  const locale = lang === "en" ? "en-US" : "es-MX";
  const timestamp = guide.refreshedAt || guide.generatedAt;
  const date = timestamp && !Number.isNaN(new Date(timestamp).getTime())
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp))
    : "";

  doc.setProperties({ title, subject: pdfText(t.results.eyebrow), author: "Swira" });

  let y = 0;
  const setColor = (key) => doc.setTextColor(...palette[key]);
  const drawHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.setTextColor(...palette.green);
    doc.text("swira", margin, 15);
    doc.setTextColor(...palette.ink);
    doc.text(".", margin + doc.getTextWidth("swira"), 15);
    doc.setDrawColor(...palette.line);
    doc.setLineWidth(0.35);
    doc.line(margin, 19, pageWidth - margin, 19);
    y = 27;
  };

  const addPage = () => {
    doc.addPage();
    drawHeader();
  };

  const ensureSpace = (needed) => {
    if (y + needed > bottomLimit) addPage();
  };

  const drawSectionHeading = (label, accent = "green") => {
    ensureSpace(15);
    y += 5;
    doc.setFillColor(...palette[accent]);
    doc.roundedRect(margin, y, 1.5, 6, 0.7, 0.7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    setColor("ink");
    doc.text(pdfText(label), margin + 5, y + 4.8);
    y += 10;
  };

  const drawContentCard = (content, accent = "green", fill = [255, 255, 255]) => {
    const value = pdfText(content);
    if (!value) return;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.2);
    const lines = doc.splitTextToSize(value, width - 17);
    const lineHeight = 5.1;
    const cardHeight = Math.max(18, lines.length * lineHeight + 10);
    ensureSpace(cardHeight + 3);
    doc.setDrawColor(...palette.line);
    doc.setFillColor(...fill);
    doc.roundedRect(margin, y, width, cardHeight, 2.4, 2.4, "FD");
    doc.setFillColor(...palette[accent]);
    doc.roundedRect(margin, y, 1.6, cardHeight, 0.7, 0.7, "F");
    setColor("body");
    doc.text(lines, margin + 8, y + 7, { lineHeightFactor: 1.35 });
    y += cardHeight + 3;
  };

  const drawListItem = (item) => {
    const clean = pdfText(item);
    if (!clean) return;
    const accent = /^(🚨|🔴)/u.test(item) ? "red" : /^(⚠️|🟠)/u.test(item) ? "orange" : "green";
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.8);
    const lines = doc.splitTextToSize(clean, width - 18);
    const lineHeight = 5;
    const cardHeight = Math.max(17, lines.length * lineHeight + 9);
    ensureSpace(cardHeight + 2.5);
    doc.setDrawColor(...palette.line);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y, width, cardHeight, 2.2, 2.2, "FD");
    doc.setFillColor(...palette[accent]);
    doc.circle(margin + 7, y + 8, 1.5, "F");
    setColor("body");
    doc.text(lines, margin + 12, y + 6.8, { lineHeightFactor: 1.35 });
    y += cardHeight + 2.5;
  };

  drawHeader();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setColor("green");
  doc.text(pdfText(t.results.eyebrow).toLocaleUpperCase(locale), margin, y);
  y += 9;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  setColor("ink");
  const titleLines = doc.splitTextToSize(title, width);
  doc.text(titleLines, margin, y, { lineHeightFactor: 1.15 });
  y += titleLines.length * 8 + 2;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  setColor("muted");
  const profileDetails = [
    profile?.age ? t.results.age.replace("{age}", profile.age) : "",
    profile?.sex ? (profile.sex === "male" ? t.panel.male : t.panel.female) : "",
  ].filter(Boolean).join(" · ");
  if (profileDetails) {
    doc.text(pdfText(profileDetails), margin, y);
    y += 5;
  }
  if (date) {
    doc.text(`${pdfText(t.results.lastUpdated)}: ${date}`, margin, y);
    y += 8;
  } else y += 4;

  const scoreGap = 5;
  const scoreWidth = (width - scoreGap) / 2;
  const scoreHeight = 34;
  const drawScore = (x, label, score, fillColor, barColor) => {
    doc.setDrawColor(...palette.line);
    doc.setFillColor(...fillColor);
    doc.roundedRect(x, y, scoreWidth, scoreHeight, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    setColor("body");
    doc.text(pdfText(label), x + 6, y + 8);
    doc.setFontSize(19);
    doc.setTextColor(...barColor);
    doc.text(`${Number(score).toFixed(2)}%`, x + 6, y + 20);
    doc.setFillColor(215, 231, 222);
    doc.roundedRect(x + 6, y + 25, scoreWidth - 12, 2.3, 1, 1, "F");
    doc.setFillColor(...barColor);
    doc.roundedRect(x + 6, y + 25, (scoreWidth - 12) * Math.min(100, Math.max(0, Number(score))) / 100, 2.3, 1, 1, "F");
  };
  drawScore(margin, t.results.clinical, guide.clinicalProbability, palette.greenPale, palette.green);
  drawScore(margin + scoreWidth + scoreGap, t.results.behavioral, guide.behavioralProbability, palette.bluePale, palette.blue);
  y += scoreHeight + 4;

  drawSectionHeading(t.results.summaryTitle);
  drawContentCard(summary || t.results.noSummary, "green", palette.greenPale);

  drawSectionHeading(t.results.explanationsTitle, "blue");
  if (explanations.length) explanations.forEach(drawListItem);
  else drawContentCard(t.results.noExplanations, "blue", palette.bluePale);

  drawSectionHeading(t.results.recommendationsTitle);
  if (recommendations.length) recommendations.forEach(drawListItem);
  else drawContentCard(t.results.noRecommendations, "green", palette.greenPale);

  ensureSpace(29);
  doc.setDrawColor(...palette.line);
  doc.setFillColor(245, 249, 246);
  const disclaimerLines = doc.splitTextToSize(
    `${pdfText(t.results.disclaimerTitle)} ${pdfText(t.results.disclaimerText)}`,
    width - 14,
  );
  const disclaimerHeight = Math.max(20, disclaimerLines.length * 4.5 + 10);
  doc.roundedRect(margin, y + 2, width, disclaimerHeight, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  setColor("body");
  doc.text(disclaimerLines, margin + 7, y + 9, { lineHeightFactor: 1.3 });

  const pageCount = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...palette.line);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setColor("muted");
    doc.text("Swira", margin, pageHeight - 7);
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 7, { align: "right" });
  }

  doc.save(safeFilename(profileName, lang));
}
