// The specialized tool namespaces a message's text selects are Native's shared configuration (src/native-configuration.mjs), which
// the benchmark runner applies to its task too. Background processes are not selected: Native always has them.
// The window itself reaches the rule through the modules that build thread/start and turn/start (src/thread-start-params.mjs,
// src/turn-start-params.mjs). These names stay for the window's unit tests of the rule, which the carry-over ledger cites as the
// classic window's (docs/ui-spec/ledger.md); they go once the ledger cites the rule where it now lives.
export { nativeSpecializedNamespaceNames as specializedToolNamespaceNames, nativeSpecializedSelection as specializedToolSelection } from "../../src/native-configuration.mjs";
