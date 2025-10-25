export function convertColor({ r, g, b }) {
  console.log(" convertColor used");
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(
    b * 255
  )})`;
}

export function extractVisualStyles(node) {
  console.log(" extractVisualStyles used");
  const styles = {};
  const fillColor = node.fills?.[0]?.color;
  const stroke = node.strokes?.[0];
  const strokeColor = stroke?.color;
  const strokeWeight = stroke?.strokeWeight;

  if (fillColor) styles.backgroundColor = convertColor(fillColor);
  if (strokeColor) {
    styles.borderColor = convertColor(strokeColor);
    styles.borderWidth = strokeWeight ? `${strokeWeight}px` : "1px";
    styles.borderStyle = "solid";
  }

  return styles;
}

export function extractTextStyles(textNode) {
  console.log(" extractTextStyles used");
  if (!textNode || textNode.type !== "TEXT") return {};
  const font = textNode.style;
  if (!font) return {};

  const styles = {};
  if (font.fontFamily) styles.fontFamily = font.fontFamily;
  if (font.fontWeight) styles.fontWeight = font.fontWeight;
  if (font.fontSize) styles.fontSize = `${font.fontSize}px`;
  if (font.textAlignHorizontal)
    styles.textAlign = font.textAlignHorizontal.toLowerCase();

  const textColor = textNode.fills?.[0]?.color;
  if (textColor) styles.color = convertColor(textColor);

  return styles;
}

export function extractLayoutStyles(node) {
  console.log(" extractLayoutStyles used");
  const styles = {};
  const bounds = node.absoluteBoundingBox;
  const radius = node.cornerRadius;

  if (bounds?.width) styles.width = `${Math.round(bounds.width)}px`;
  if (bounds?.height) styles.height = `${Math.round(bounds.height)}px`;
  if (typeof radius === "number") styles.borderRadius = `${radius}px`;
  else if (typeof radius === "string") styles.borderRadius = radius;

  return styles;
}
