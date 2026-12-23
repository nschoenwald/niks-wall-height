// Node loader hooks: resolve Foundry's import aliases and replace the classes that need a running client with stubs.
const STUBS = /(placeable-object|abstract\/(document|data|_module)|elevated-surface-exposure-polygon|placeables\/token)\.mjs$/;
const STUB = "export default class Stub { static compute() { return null; } }; export { Stub as DataModel };";
let root;

export function initialize(data) {
  root = data.root;
}

export async function resolve(specifier, context, next) {
  if (context.parentURL?.startsWith(root) && STUBS.test(specifier)) {
    return { url: `data:text/javascript,${encodeURIComponent(STUB)}`, shortCircuit: true };
  }
  const alias = specifier.match(/^@(client|common)\/(.*)$/);
  return next(alias ? `${root}/${alias[1]}/${alias[2]}` : specifier, context);
}
