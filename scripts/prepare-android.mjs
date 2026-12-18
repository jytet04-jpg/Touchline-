import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('android:screenOrientation')) {
    manifest = manifest.replace(
      /<activity\b/,
      '<activity\n            android:screenOrientation="portrait"'
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('Updated AndroidManifest.xml with portrait orientation lock.');
  }
}

const valuesDir = path.resolve('android/app/src/main/res/values');
const bgPath = path.join(valuesDir, 'ic_launcher_background.xml');
const colorsPath = path.join(valuesDir, 'colors.xml');

if (fs.existsSync(bgPath)) {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#A69ED8</color>
</resources>
`;
  fs.writeFileSync(bgPath, xml, 'utf8');
  console.log('Updated ic_launcher_background.xml to #A69ED8.');
} else if (fs.existsSync(colorsPath)) {
  let colorsXml = fs.readFileSync(colorsPath, 'utf8');
  if (colorsXml.includes('ic_launcher_background')) {
    colorsXml = colorsXml.replace(
      /<color name="ic_launcher_background">.*?<\/color>/,
      '<color name="ic_launcher_background">#A69ED8</color>'
    );
    fs.writeFileSync(colorsPath, colorsXml, 'utf8');
    console.log('Updated ic_launcher_background in colors.xml to #A69ED8.');
  }
}

const stringsPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(
    /<string name="app_name">.*?<\/string>/,
    '<string name="app_name">Touchline</string>'
  );
  stringsXml = stringsXml.replace(
    /<string name="title_activity_main">.*?<\/string>/,
    '<string name="title_activity_main">Touchline</string>'
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
  console.log('Ensured strings.xml app_name is Touchline.');
}

const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let stylesXml = fs.readFileSync(stylesPath, 'utf8');
  if (!stylesXml.includes('windowFullscreen')) {
    stylesXml = stylesXml.replace(
      /(<style name="AppTheme\.NoActionBar"[^>]*>)/,
      `$1\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>`
    );
    fs.writeFileSync(stylesPath, stylesXml, 'utf8');
    console.log('Configured AppTheme.NoActionBar for fullscreen edge-to-edge display.');
  }
}
