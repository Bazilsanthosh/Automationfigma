import fs from "fs";
import path from "path";
import { validPropsMap } from "../validPropsMap.js";
import { validNames } from "../validNames.js";
import { fetchSemanticFigmaComponents } from "./featch.js";

async function injectVariants({ token, fileKey, res }) {
  if (!token || !fileKey) {
    console.error("Missing Figma token or file key");
    res?.status(400).send("Missing Figma token or file key");
    return;
  }

  try {
    const fetchedData = await fetchSemanticFigmaComponents({ token, fileKey });
    if (!Array.isArray(fetchedData)) {
      console.error("Invalid fetched data format");
      res?.status(500).send("Invalid fetched data format");
      return;
    }

    const { componentNamesArray, variantNamesArray } =
      getUniqueNames(fetchedData);
    generateFiles(componentNamesArray);
    injectVariantsIntoJSX(componentNamesArray, variantNamesArray, fetchedData);

    // Send response after all files are written
    res?.status(200).send("✅ Components and variants injected successfully");
  } catch (error) {
    console.error(" Injection error:", error.stack || error.message || error);
    res?.status(500).send("Failed to inject components");
  }
}
///////////////////////////////////////////////////////////////////////////////////////////////

function getUniqueNames(fetchedData) {
  const uniqueComponentNames = new Set();
  const uniqueVariantNames = new Set();

  for (const { semantic } of fetchedData) {
    const { name, type } = semantic;
    if (name && validNames.includes(name)) {
      uniqueComponentNames.add(name);
    }

    if (name && type) {
      const variantKey = `${name}${
        type.charAt(0).toUpperCase() + type.slice(1)
      }`;
      uniqueVariantNames.add(variantKey);
    }
  }

  return {
    componentNamesArray: Array.from(uniqueComponentNames),
    variantNamesArray: Array.from(uniqueVariantNames),
  };
}

function generateFiles(componentNamesArray) {
  const outDir = path.join(process.cwd(), "../front-end/src/components");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  for (const name of componentNamesArray) {
    const jsxPath = path.join(outDir, `${name}.jsx`);
    const cssPath = path.join(outDir, `${name}.module.css`);
    const jsxPlaceholder = `// ${name} component\n`;
    const cssPlaceholder = `/* ${name} css file */\n`;

    fs.writeFileSync(jsxPath, jsxPlaceholder);
    fs.writeFileSync(cssPath, cssPlaceholder);
  }
}

function filterValidProps(componentName, propsObj) {
  const validKeys = validPropsMap[componentName] || [];
  const filteredEntries = Object.entries(propsObj).filter(([key, value]) => {
    const isValid = validKeys.includes(key);
    const isTruthyBoolean = typeof value === "boolean" ? value : true;
    const isNotFalseString = value !== "false";
    return isValid && isTruthyBoolean && isNotFalseString;
  });

  return filteredEntries
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(",\n      ");
}

function injectVariantsIntoJSX(
  componentNamesArray,
  uniqueVariantNames,
  fetchedData
) {
  const outDir = path.join(process.cwd(), "../front-end/src/components");
  const groupedVariants = {};
  const cssContentMap = {};
  const indexPath = path.join(outDir, "index.js");
  const exportLines = [];

  for (const { semantic, css } of fetchedData) {
    const { name, type, buttonText, icon } = semantic;
    if (!name || !type) continue;

    const variantKey = `${name}${type.charAt(0).toUpperCase() + type.slice(1)}`;
    if (!uniqueVariantNames.includes(variantKey)) continue;
    const cssClassName = variantKey;
    const hasChildren = !!buttonText || !!icon;
    const filteredProps = filterValidProps(name, semantic);

    if (!groupedVariants[name]) groupedVariants[name] = [];
    groupedVariants[name].push({
      variantKey,
      cssClassName,
      hasChildren,
      fallback: buttonText || name,
      props: filteredProps,
    });

    if (!cssContentMap[name]) cssContentMap[name] = new Set();
    const cssBlock = `
.${cssClassName} {
${Object.entries(css)
  .map(([key, value]) => {
    if (key.toLowerCase().includes("icon")) return "";
    const cssProp = key.replace(/([A-Z])/g, "-$1").toLowerCase();
    return `  ${cssProp}: ${value};`;
  })
  .join("\n")}
}`;
    cssContentMap[name].add(cssBlock);
  }

  for (const name of componentNamesArray) {
    const variants = groupedVariants[name];
    if (!variants || variants.length === 0) continue;

    const jsxPath = path.join(outDir, `${name}.jsx`);
    const cssPath = path.join(outDir, `${name}.module.css`);
    const importAlias = `Ant${name}`;

    if (name.toLowerCase() === "message") {
      const jsxContent = `
import React from "react";
import styles from "./${name}.module.css";

const Message = ({ message = "" }) => {
  if (!message) return null;
  return <div className="messagenormal">{message}</div>;
};

export default Message;
`;
      fs.writeFileSync(jsxPath, jsxContent);
      fs.writeFileSync(
        cssPath,
        Array.from(cssContentMap[name] || []).join("\n\n")
      );
      exportLines.push(`export { default as ${name} } from "./${name}";`);
      continue;
    }
    console.log("variants:", variants);
    const variantMapEntries = variants
      .map(
        (v) => `  ${v.variantKey}: {
    props: {
      ${v.props}
    },
    className: styles.${v.cssClassName},
    fallback: "${v.fallback}",
    hasChildren: ${v.variantKey.startsWith("Input") ? "false" : v.hasChildren}
  }`
      )
      .join(",\n");

    const jsxContent = `
import React from "react";
import { ${name} as ${importAlias} } from "antd";
import styles from "./${name}.module.css";

 const variantMap = {
${variantMapEntries}
};

  export const ${name} = ({ variant = "${variants[0].variantKey}", children, title, ...props }) => {
  const config = variantMap[variant] || variantMap["${variants[0].variantKey}"];
  const { props: defaultProps, className, fallback, hasChildren } = config;

  return (
    <${importAlias}
      {...defaultProps}
      className={className}
      {...props}
    >
      {!variant.startsWith("Input") && hasChildren ? (children || title || fallback) : null}
    </${importAlias}>
  );
};
export { variantMap };

`;

    fs.writeFileSync(jsxPath, jsxContent);
    fs.writeFileSync(
      cssPath,
      Array.from(cssContentMap[name] || []).join("\n\n")
    );
    exportLines.push(
      `export { ${name}, variantMap as ${name}VariantMap } from "./${name}";`
    );
  }

  fs.writeFileSync(indexPath, exportLines.join("\n") + "\n");
}

export default injectVariants;
