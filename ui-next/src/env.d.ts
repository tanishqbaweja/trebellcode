// Values ui-next/vite.config.ts writes into the build (define): read them through src/build-info.ts.
declare const __TB_VERSION__: string;
declare const __TB_BUILD_ID__: string;

// The part of Prism that colours code (src/code/colours.ts); the package ships no types of its own.
declare module "prismjs" {
  interface Token {
    readonly type: string;
    readonly content: Content;
  }
  type Content = string | Token | readonly (string | Token)[];
  const Prism: { manual: boolean; readonly languages: Readonly<Record<string, object | undefined>>; tokenize(text: string, grammar: object): Content };
  namespace Prism {
    export type { Content, Token };
  }
  export default Prism;
}
