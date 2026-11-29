/* Minimal Figma plugin: creates color variables and text styles from design/design-tokens.json.
   Values are embedded here so the plugin works without file access.
   Install: Figma → Plugins → Development → New Plugin… → link this folder.
   Run: Plugins → Development → Novgorod Map — Design Tokens. */

const colors = {
  bg: { r: 0.953, g: 0.961, b: 0.969 },
  surface: { r: 1, g: 1, b: 1 },
  ink: { r: 0.122, g: 0.161, b: 0.2 },
  muted: { r: 0.392, g: 0.455, b: 0.545 },
  accent: { r: 0.184, g: 0.435, b: 0.416 },
  accentDark: { r: 0.141, g: 0.345, b: 0.329 },
  accentSoft: { r: 0.898, g: 0.945, b: 0.937 },
  line: { r: 0.839, g: 0.867, b: 0.89 },
  dash: { r: 0.392, g: 0.455, b: 0.545 },
  warning: { r: 0.851, g: 0.474, b: 0.024 }
};

const textStyles = [
  { name: 'Title / 18 Bold', size: 18, weight: 700 },
  { name: 'Section / 15 Semibold', size: 15, weight: 600 },
  { name: 'Body / 14 Regular', size: 14, weight: 400 },
  { name: 'Caption / 12 Regular', size: 12, weight: 400 },
  { name: 'Tiny / 10 Regular', size: 10, weight: 400 }
];

async function createColors() {
  if (!figma.variables || !figma.variables.createVariable) {
    return 'Переменные Figma недоступны в этой версии плагина.';
  }
  const collection = figma.variables.createVariableCollection('Novgorod Map / Colors');
  const modeId = collection.modes[0].modeId;
  for (const [name, rgb] of Object.entries(colors)) {
    const variable = figma.variables.createVariable(name, collection, 'COLOR');
    variable.setValueForMode(modeId, rgb);
  }
  return null;
}

function createTextStyles() {
  let created = 0;
  for (const item of textStyles) {
    const style = figma.createTextStyle();
    style.name = item.name;
    style.fontSize = item.size;
    style.lineHeight = { unit: 'PERCENT', value: 140 };
    try {
      style.fontName = { family: 'Inter', style: item.weight === 700 ? 'Bold' : item.weight === 600 ? 'Semi Bold' : 'Regular' };
    } catch (e) {
      try {
        style.fontName = { family: 'Roboto', style: item.weight === 700 ? 'Bold' : item.weight === 600 ? 'Medium' : 'Regular' };
      } catch (e2) {
        // Fonts may be missing in a clean document; size still applies.
      }
    }
    created++;
  }
  return created;
}

async function main() {
  const colorWarning = await createColors();
  const count = createTextStyles();
  const message = colorWarning
    ? `${colorWarning} Текстовых стилей создано: ${count}.`
    : `Готово: 10 цветовых переменных и ${count} текстовых стилей.`;
  figma.notify(message);
  figma.closePlugin();
}

main();
