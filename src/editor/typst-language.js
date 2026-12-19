import * as monaco from 'monaco-editor/editor/editor.api.js'
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js'

monaco.languages.register({ id: 'typst', extensions: ['.typ'] })
monaco.languages.setLanguageConfiguration('typst', {
  comments: { lineComment: '//', blockComment: ['/*', '*/'] },
  brackets: [
    ['(', ')'],
    ['[', ']'],
    ['{', '}'],
  ],
})
monaco.languages.setMonarchTokensProvider('typst', {
  tokenizer: {
    root: [
      [/\\./, 'escape'],
      [/\/\/.*/, 'comment'],
      [/\/\*/, 'comment', '@comment'],
      [/```.*/, 'string.raw', '@fence'],
      [/`[^`]*`/, 'string.raw'],
      [/"(?:[^"\\]|\\.)*"/, 'string'],
      [/^\s*=+(?=\s)/, 'heading'],
      [/^\s*[-+\/](?=\s)/, 'keyword'],
      [/#[-\w.]+/, 'keyword'],
      [/@[-\w:]+|<[-\w:]+>/, 'tag'],
      [/\$/, 'math', '@math'],
      [/\*[^*]+\*/, 'strong'],
      [/_[^_]+_/, 'emphasis'],
      [/[a-zA-Z][\w.-]*(?=\()/, 'function'],
      [
        /\b(?:let|set|show|import|from|as|if|else|for|in|none|true|false|auto)\b/,
        'keyword',
      ],
      [/\b\d+(?:\.\d+)?(?:pt|em|cm|mm|in|deg|fr|%)?/, 'number'],
      [/[{}()\[\]]/, '@brackets'],
    ],
    math: [
      [/\\./, 'escape'],
      [/\$/, 'math', '@pop'],
      [/[{}()\[\]]/, '@brackets'],
      [/[^$\\{}()\[\]]+/, 'math'],
    ],
    comment: [
      [/\/\*/, 'comment', '@push'],
      [/\*\//, 'comment', '@pop'],
      [/[^*/]+/, 'comment'],
      [/./, 'comment'],
    ],
    fence: [
      [/\s*```.*/, 'string.raw', '@pop'],
      [/.+/, 'string.raw'],
    ],
  },
})
const light = {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'heading', foreground: '075B47', fontStyle: 'bold' },
    { token: 'keyword', foreground: '124EB7' },
    { token: 'function', foreground: '6A33A4' },
    { token: 'math', foreground: '8D3071' },
    { token: 'number', foreground: '006557' },
    { token: 'string', foreground: 'A03711' },
    { token: 'strong', fontStyle: 'bold' },
    { token: 'emphasis', fontStyle: 'italic' },
    { token: 'tag', foreground: '805000' },
  ],
  colors: {
    'editorBracketMatch.background': '#FFDF69',
    'editorBracketMatch.border': '#986000',
    'editorBracketMatch.foreground': '#17251B',
  },
}
monaco.editor.defineTheme('studio', light)
monaco.editor.defineTheme('studio-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'heading', foreground: '84EDC3', fontStyle: 'bold' },
    { token: 'keyword', foreground: '91C5FF' },
    { token: 'function', foreground: 'D4AEFF' },
    { token: 'math', foreground: 'FFAED6' },
    { token: 'number', foreground: '83E3D7' },
    { token: 'string', foreground: 'FFBE90' },
    { token: 'comment', foreground: '99B1A7' },
    { token: 'strong', fontStyle: 'bold' },
    { token: 'emphasis', fontStyle: 'italic' },
    { token: 'tag', foreground: 'FFDC85' },
  ],
  colors: {
    ...light.colors,
    'editor.background': '#192320',
    'editor.foreground': '#F0F6F4',
    'editorLineNumber.foreground': '#99AEA6',
    'editorLineNumber.activeForeground': '#8DF3C7',
  },
})
