const FIGMA_API = "https://api.figma.com/v1/files";
//const FIGMA_IMAGES_API = "https://api.figma.com/v1/images";
import {
  extractVisualStyles,
  extractTextStyles,
  extractLayoutStyles,
} from "./helpercss.js";

function normalizeName(name = "") {
  //console.log(" normalizeName used");
  const firstWord = name
    .replace(/[^a-zA-Z0-9 ]/g, " ") // remove non-alphanumeric except space
    .trim()
    .split(/[\s-_]+/)[0]; // get the first word

  return firstWord
    ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase()
    : "";
}

//  function for Ant Design-compatible semantic metadata
function parseSemanticMeta(name = "", css = {}, variantProps = {}) {
  const normalizedName = normalizeName(name);

  return {
    name: normalizedName, // normalized for consistent naming
    type: variantProps.Type?.value?.toLowerCase() || "default",
    size: variantProps.Size?.value?.toLowerCase() || "middle",
    shape: variantProps.Shape?.value?.toLowerCase() || "default",
    ghost: variantProps.Ghost?.value === "True",
    danger:
      variantProps.Danger?.value === "True" ||
      (css.backgroundColor?.includes("255, 77, 79") ?? false),
    disabled: variantProps.State?.value?.toLowerCase() === "disabled",
    icon: variantProps.Icon?.value === "True" || css.iconId ? true : false,
  };
}

function findIconRecursive(node) {
  if (!node) return null;
  if (node.type === "VECTOR" || node.name?.toLowerCase().includes("icon"))
    return node;
  return node.children?.map(findIconRecursive).find(Boolean) || null;
}

//  Scan components
function scanNode(node, flat = []) {
  if (!node || typeof node !== "object") return flat;

  const validTypes = ["COMPONENT", "COMPONENT_SET", "INSTANCE"];
  if (!validTypes.includes(node.type)) return flat;

  const name = node.name || "Unnamed";
  const textNode =
    node.type === "TEXT" ? node : node.children?.find((n) => n.type === "TEXT");
  const iconNode = findIconRecursive(node);

  const css = {
    ...extractVisualStyles(node),
    ...extractTextStyles(textNode),
    ...extractLayoutStyles(node),
    iconId: iconNode?.id || null,
  };

  const variantProps = node.componentProperties || {};
  const semantic = parseSemanticMeta(name, css, variantProps);

  flat.push({
    css,
    semantic: {
      ...semantic,
      buttonText: textNode?.characters || "",
    },
  });

  if (["COMPONENT_SET", "INSTANCE"].includes(node.type)) {
    node.children?.forEach((child) => scanNode(child, flat));
  }

  return flat;
}

export async function fetchSemanticFigmaComponents({ token, fileKey }) {
  try {
    if (!token || !fileKey) throw new Error("Missing token or fileKey");

    const res = await fetch(`${FIGMA_API}/${fileKey}`, {
      headers: { "X-Figma-Token": token },
    });

    if (!res.ok) {
      throw new Error(`Figma API error: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();
    const pages = data.document?.children || [];
    const designPage = pages.find((p) => p.name === "Design");
    if (!designPage) throw new Error(`Page "Design" not found.`);

    let flatNodes = [];
    designPage.children
      ?.filter((node) => node.type === "FRAME")
      .forEach((frame) => {
        frame.children?.forEach((child) => {
          if (["COMPONENT", "COMPONENT_SET", "INSTANCE"].includes(child.type)) {
            flatNodes = scanNode(child, flatNodes);
          }
        });
      });

    return flatNodes; //  Just return scanned nodes
  } catch (err) {
    console.error("Semantic fetch failed:", err.message);
    return [];
  }
}
/*  {
    css: {
      backgroundColor: 'rgb(212, 136, 6)',
      width: '44px',
      height: '22px',
      borderRadius: '16px',
      iconId: null
    },
    semantic: {
      name: 'Switch',
      type: 'default',
      size: 'default',
      shape: 'default',
      ghost: false,
      danger: false,
      disabled: false,
      icon: false,
      buttonText: ''
    }
  }*/
