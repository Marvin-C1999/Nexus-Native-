const fs = require('fs');
const path = require('path');

const reanimatedDir = path.join(__dirname, '..', 'node_modules', 'react-native-reanimated');
if (!fs.existsSync(reanimatedDir)) {
  console.log('react-native-reanimated not installed yet, skipping NDK 27 patch.');
  process.exit(0);
}

const mainCmakePath = path.join(reanimatedDir, 'android', 'CMakeLists.txt');
if (fs.existsSync(mainCmakePath)) {
  let content = fs.readFileSync(mainCmakePath, 'utf8');
  if (content.includes('-Wall -Werror')) {
    content = content.replace(/-Wall\s+-Werror/g, '-Wall -Wno-error');
    fs.writeFileSync(mainCmakePath, content, 'utf8');
    console.log('Patched react-native-reanimated/android/CMakeLists.txt (-Wno-error for NDK 27 Clang 18).');
  }
}

const targets = [
  {
    file: path.join(reanimatedDir, 'android', 'src', 'main', 'cpp', 'reanimated', 'CMakeLists.txt'),
    target: 'reanimated',
  },
  {
    file: path.join(reanimatedDir, 'android', 'src', 'main', 'cpp', 'worklets', 'CMakeLists.txt'),
    target: 'worklets',
  },
];

for (const { file, target } of targets) {
  if (!fs.existsSync(file)) continue;
  let content = fs.readFileSync(file, 'utf8');
  if (!content.includes('max-page-size=16384')) {
    content += `\ntarget_link_options(${target} PRIVATE "-Wl,-z,max-page-size=16384")\n`;
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Patched ${target} CMakeLists.txt with 16KB page-size linker option.`);
  }
}
