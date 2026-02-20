function getIframeDocument() {
  const iframe = document.getElementById("analysis-frame");
  const doc =
    iframe.contentDocument ||
    iframe.contentWindow.document ||
    iframe.document;

  if (!doc.documentElement) {
    doc.open();
    doc.write("<!doctype html><html><head></head><body></body></html>");
    doc.close();
  }

  return doc;
}

function analyzeCssUsage(cssText, htmlText) {
  const iframeDoc = getIframeDocument();

  // Reset iframe content
  iframeDoc.open();
  iframeDoc.write("<!doctype html><html><head></head><body></body></html>");
  iframeDoc.close();

  const head = iframeDoc.head || iframeDoc.getElementsByTagName("head")[0];
  const body = iframeDoc.body || iframeDoc.getElementsByTagName("body")[0];

  // Inject HTML
  body.innerHTML = htmlText || "";

  // Inject CSS
  const styleEl = iframeDoc.createElement("style");
  styleEl.textContent = cssText || "";
  head.appendChild(styleEl);

  const usedRules = [];

  try {
    const sheet = styleEl.sheet;
    if (!sheet) return "";

    const rules = sheet.cssRules || sheet.rules;
    if (!rules) return "";

    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];

      // Handle nested rules (e.g., @media, @supports)
      if (rule.type === CSSRule.MEDIA_RULE || rule.type === CSSRule.SUPPORTS_RULE) {
        const nestedUsed = [];
        const nestedRules = rule.cssRules || rule.rules;

        for (let j = 0; j < nestedRules.length; j++) {
          const nestedRule = nestedRules[j];
          if (nestedRule.type === CSSRule.STYLE_RULE) {
            if (styleRuleUsed(iframeDoc, nestedRule)) {
              nestedUsed.push(nestedRule.cssText);
            }
          }
        }

        if (nestedUsed.length) {
          usedRules.push(
            `@${rule.name || "media"} ${rule.conditionText} {\n  ${nestedUsed
              .join("\n  ")
              .replace(/\n/g, "\n  ")}\n}`
          );
        }

        continue;
      }

      // Regular style rule
      if (rule.type === CSSRule.STYLE_RULE) {
        if (styleRuleUsed(iframeDoc, rule)) {
          usedRules.push(rule.cssText);
        }
      }
    }
  } catch (e) {
    console.error("Error analyzing CSS usage:", e);
    return "";
  }

  return formatCssOutput(usedRules);
}

function styleRuleUsed(doc, styleRule) {
  const selectorText = styleRule.selectorText;
  if (!selectorText) return false;

  const selectors = selectorText.split(",").map((s) => s.trim());

  for (const sel of selectors) {
    if (!sel) continue;
    try {
      const matches = doc.querySelectorAll(sel);
      if (matches && matches.length > 0) return true;
    } catch (e) {
      // Invalid selector; ignore
      continue;
    }
  }

  return false;
}

// Very light reformat: join rules with blank lines
function formatCssOutput(rules) {
  if (!rules.length) return "";

  // Ensure each rule ends with a semicolon inside declarations (cssText usually already does)
  return rules.join("\n\n");
}

function showCopiedFeedback(button) {
  const originalText = button.textContent;
  button.textContent = "Copied";
  button.disabled = true;
  setTimeout(() => {
    button.textContent = originalText;
    button.disabled = false;
  }, 1200);
}

function setup() {
  const cssInput = document.getElementById("css-input");
  const htmlInput = document.getElementById("html-input");
  const analyzeBtn = document.getElementById("analyze-btn");
  const resultOutput = document.getElementById("result-output");
  const copyBtn = document.getElementById("copy-btn");

  analyzeBtn.addEventListener("click", () => {
    const cssText = cssInput.value;
    const htmlText = htmlInput.value;
    const result = analyzeCssUsage(cssText, htmlText);
    resultOutput.value = result || "/* No applied CSS rules detected */";
  });

  copyBtn.addEventListener("click", async () => {
    const text = resultOutput.value;
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      showCopiedFeedback(copyBtn);
    } catch (e) {
      console.error("Clipboard error:", e);
    }
  });
}

document.addEventListener("DOMContentLoaded", setup);