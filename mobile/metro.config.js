const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const jsoMetroPlugin = require('obfuscator-io-metro-plugin')(
  {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.75,
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.35,
    debugProtection: true,
    disableConsoleOutput: true,
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    renameGlobals: false,
    rotateStringArray: true,
    selfDefending: true,
    shuffleStringArray: true,
    splitStrings: true,
    splitStringsChunkLength: 8,
    stringArray: true,
    stringArrayEncoding: ['rc4'],
    stringArrayThreshold: 0.75,
    unicodeEscapeSequence: false,
  },
  {
    runInDev: false,
    logObfuscatedFiles: false,
  },
);

const defaultConfig = getDefaultConfig(__dirname);

const enableObfuscation =
  process.env.NODE_ENV === 'production' && process.env.NEXUS_JS_OBFUSCATION !== 'false';

const customConfig = {
  ...(enableObfuscation ? jsoMetroPlugin : {}),
};

module.exports = mergeConfig(defaultConfig, customConfig);
