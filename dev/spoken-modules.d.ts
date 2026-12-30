/** Made up by make-voices.mjs: every `spoken()` in game/ and ui/, by the name of its file. */
declare module 'spoken-modules' {
  const modules: Record<string, () => { by: string; text: string }[]>;
  export = modules;
}
